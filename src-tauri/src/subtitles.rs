//! Caption tracks: YouTube captions via yt-dlp, sidecar `.srt` / `.vtt` files
//! and subtitle streams inside local videos (via FFmpeg), and plain-text
//! export for timestamp notes.

use serde::Serialize;
use serde_json::Value;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU32, Ordering};
use tauri::{AppHandle, Manager};

use crate::downloader::{clean_error, tool_cmd, ytdlp_cmd};

const MAX_SUBTITLE_BYTES: u64 = 8 * 1024 * 1024;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Track {
    lang: String,
    name: Option<String>,
    /// Auto-generated (speech recognition or machine translation).
    auto: bool,
    /// Direct VTT URL when YouTube serves a plain file; None when only a
    /// segmented stream exists and yt-dlp has to assemble it.
    url: Option<String>,
}

fn tracks_from(dict: Option<&Value>, auto: bool) -> Vec<Track> {
    let Some(map) = dict.and_then(Value::as_object) else { return vec![] };
    map.iter()
        .filter(|(lang, _)| *lang != "live_chat")
        .map(|(lang, formats)| {
            let formats = formats.as_array().cloned().unwrap_or_default();
            let vtt = formats.iter().find(|f| {
                f.get("ext").and_then(Value::as_str) == Some("vtt")
                    && !f.get("protocol").and_then(Value::as_str).unwrap_or("").starts_with("m3u8")
            });
            Track {
                lang: lang.clone(),
                name: formats
                    .iter()
                    .find_map(|f| f.get("name").and_then(Value::as_str))
                    .map(String::from),
                auto,
                url: vtt.and_then(|f| f.get("url")).and_then(Value::as_str).map(String::from),
            }
        })
        .collect()
}

#[tauri::command]
pub async fn subtitle_tracks(app: AppHandle, video_id: String) -> Result<Vec<Track>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let out = ytdlp_cmd(&app)?
            .args(["-J", "--skip-download", "--no-playlist", "--ignore-config", "--no-warnings", "--"])
            .arg(format!("https://www.youtube.com/watch?v={video_id}"))
            .output()
            .map_err(|e| e.to_string())?;
        if !out.status.success() {
            return Err(clean_error(&String::from_utf8_lossy(&out.stderr)));
        }
        let v: Value = serde_json::from_slice(&out.stdout).map_err(|e| e.to_string())?;
        let mut tracks = tracks_from(v.get("subtitles"), false);
        tracks.extend(tracks_from(v.get("automatic_captions"), true));
        Ok(tracks)
    })
    .await
    .map_err(|e| e.to_string())?
}

/// The caption file for one track, as VTT text.
#[tauri::command]
pub async fn fetch_subtitle(
    app: AppHandle,
    video_id: String,
    lang: String,
    auto: bool,
    url: Option<String>,
) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        if let Some(url) = url {
            if let Ok(text) = reqwest::blocking::get(&url)
                .and_then(|r| r.error_for_status())
                .and_then(|r| r.text())
            {
                if text.trim_start().starts_with("WEBVTT") {
                    return Ok(text);
                }
            }
            // Fall through: let yt-dlp try when the direct link fails.
        }

        let dir = app
            .path()
            .app_cache_dir()
            .map_err(|e| e.to_string())?
            .join("subs")
            .join(format!("{video_id}-{lang}-{}", std::process::id()));
        fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        let out = ytdlp_cmd(&app)?
            .args(["--skip-download", "--no-playlist", "--ignore-config", "--no-warnings"])
            .arg(if auto { "--write-auto-subs" } else { "--write-subs" })
            // Exact language only (the option takes regexes).
            .args(["--sub-langs", &format!("^{}$", regex_escape(&lang))])
            .args(["--sub-format", "vtt", "-P"])
            .arg(&dir)
            .args(["-o", "sub.%(ext)s", "--"])
            .arg(format!("https://www.youtube.com/watch?v={video_id}"))
            .output()
            .map_err(|e| e.to_string())?;
        let file = fs::read_dir(&dir)
            .ok()
            .and_then(|rd| {
                rd.filter_map(Result::ok)
                    .map(|e| e.path())
                    .find(|p| p.extension().is_some_and(|x| x == "vtt"))
            });
        let result = match file {
            Some(f) => fs::read_to_string(&f).map_err(|e| e.to_string()),
            None if !out.status.success() => Err(clean_error(&String::from_utf8_lossy(&out.stderr))),
            None => Err("No captions in that language.".into()),
        };
        let _ = fs::remove_dir_all(&dir);
        result
    })
    .await
    .map_err(|e| e.to_string())?
}

pub(crate) fn regex_escape(s: &str) -> String {
    s.chars()
        .flat_map(|c| {
            let special = "\\.+*?()|[]{}^$".contains(c);
            special.then_some('\\').into_iter().chain(std::iter::once(c))
        })
        .collect()
}

fn is_subtitle(p: &Path) -> bool {
    p.extension()
        .and_then(|e| e.to_str())
        .is_some_and(|e| e.eq_ignore_ascii_case("srt") || e.eq_ignore_ascii_case("vtt"))
}

#[derive(Serialize)]
pub struct SidecarFile {
    path: String,
    /// The part between the video name and the extension, e.g. "en" for
    /// `talk.en.srt`; empty for `talk.srt`.
    tag: String,
}

/// Subtitle files next to a local video that share its name
/// (`talk.mp4` → `talk.srt`, `talk.en.vtt`, …).
#[tauri::command]
pub fn find_sidecar_subtitles(path: String) -> Vec<SidecarFile> {
    let video = PathBuf::from(&path);
    let (Some(dir), Some(stem)) = (video.parent(), video.file_stem().and_then(|s| s.to_str())) else {
        return vec![];
    };
    let Ok(entries) = fs::read_dir(dir) else { return vec![] };
    let mut found: Vec<SidecarFile> = entries
        .filter_map(Result::ok)
        .map(|e| e.path())
        .filter(|p| is_subtitle(p))
        .filter_map(|p| {
            let name_stem = p.file_stem()?.to_str()?.to_string();
            let tag = if name_stem == stem {
                String::new()
            } else {
                name_stem.strip_prefix(&format!("{stem}."))?.to_string()
            };
            Some(SidecarFile { path: p.to_string_lossy().into_owned(), tag })
        })
        .collect();
    found.sort_by(|a, b| a.tag.cmp(&b.tag));
    found
}

/// Read a subtitle file the user picked or that sits next to their video.
#[tauri::command]
pub fn read_subtitle_file(path: String) -> Result<String, String> {
    let p = Path::new(&path);
    if !is_subtitle(p) {
        return Err("Only .srt and .vtt subtitle files can be opened.".into());
    }
    let size = fs::metadata(p).map_err(|e| e.to_string())?.len();
    if size > MAX_SUBTITLE_BYTES {
        return Err("That subtitle file is too large.".into());
    }
    let bytes = fs::read(p).map_err(|e| e.to_string())?;
    Ok(String::from_utf8_lossy(&bytes).into_owned())
}

/// Subtitle codecs FFmpeg can turn into WebVTT. Image-based ones (PGS,
/// VobSub, DVB) would need OCR.
const TEXT_SUB_CODECS: &[&str] = &["subrip", "srt", "ass", "ssa", "webvtt", "mov_text", "text"];

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EmbeddedTrack {
    /// Absolute stream index inside the file (for `-map 0:N`).
    index: u64,
    codec: String,
    /// Usually ISO 639-2 ("eng", "fre"); empty when untagged.
    lang: String,
    title: Option<String>,
    default: bool,
    forced: bool,
    hearing_impaired: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EmbeddedSubs {
    /// False when FFmpeg / ffprobe aren't available, so nothing was checked.
    ffmpeg: bool,
    tracks: Vec<EmbeddedTrack>,
    /// Image-based tracks that were skipped.
    image_tracks: usize,
}

fn tag<'a>(stream: &'a Value, key: &str) -> Option<&'a str> {
    stream
        .get("tags")?
        .as_object()?
        .iter()
        .find(|(k, _)| k.eq_ignore_ascii_case(key))
        .and_then(|(_, v)| v.as_str())
        .filter(|s| !s.trim().is_empty())
}

fn flag(stream: &Value, key: &str) -> bool {
    stream
        .get("disposition")
        .and_then(|d| d.get(key))
        .and_then(Value::as_i64)
        == Some(1)
}

/// Subtitle streams inside a local video (MKV, MP4, …).
#[tauri::command]
pub async fn embedded_subtitles(app: AppHandle, path: String) -> Result<EmbeddedSubs, String> {
    tauri::async_runtime::spawn_blocking(move || {
        if !Path::new(&path).is_file() {
            return Err("That file no longer exists.".into());
        }
        let (Some(mut probe), true) = (tool_cmd(&app, "ffprobe"), tool_cmd(&app, "ffmpeg").is_some()) else {
            return Ok(EmbeddedSubs { ffmpeg: false, tracks: vec![], image_tracks: 0 });
        };
        let out = probe
            .args(["-v", "error", "-select_streams", "s", "-show_entries"])
            .arg("stream=index,codec_name:stream_tags=language,title:stream_disposition=default,forced,hearing_impaired")
            .args(["-of", "json", "-i"])
            .arg(&path)
            .output()
            .map_err(|e| e.to_string())?;
        if !out.status.success() {
            return Err("Couldn't read the subtitle tracks in this file.".into());
        }
        let v: Value = serde_json::from_slice(&out.stdout).map_err(|e| e.to_string())?;
        let streams = v.get("streams").and_then(Value::as_array).cloned().unwrap_or_default();
        let mut tracks = vec![];
        let mut image_tracks = 0;
        for s in &streams {
            let codec = s.get("codec_name").and_then(Value::as_str).unwrap_or("").to_string();
            let Some(index) = s.get("index").and_then(Value::as_u64) else { continue };
            if !TEXT_SUB_CODECS.contains(&codec.as_str()) {
                image_tracks += 1;
                continue;
            }
            tracks.push(EmbeddedTrack {
                index,
                codec,
                lang: tag(s, "language").filter(|l| *l != "und").unwrap_or("").to_string(),
                title: tag(s, "title").map(String::from),
                default: flag(s, "default"),
                forced: flag(s, "forced"),
                hearing_impaired: flag(s, "hearing_impaired"),
            });
        }
        Ok(EmbeddedSubs { ffmpeg: true, tracks, image_tracks })
    })
    .await
    .map_err(|e| e.to_string())?
}

/// One embedded subtitle stream, converted to WebVTT text. FFmpeg has to read
/// through the whole file, so this can take a few seconds on big videos.
#[tauri::command]
pub async fn extract_embedded_subtitle(app: AppHandle, path: String, index: u64) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut cmd = tool_cmd(&app, "ffmpeg").ok_or("FFmpeg isn't installed.")?;
        let out = cmd
            .args(["-v", "error", "-nostdin", "-i"])
            .arg(&path)
            .args(["-map", &format!("0:{index}"), "-f", "webvtt", "-"])
            .output()
            .map_err(|e| e.to_string())?;
        if !out.status.success() {
            let err = String::from_utf8_lossy(&out.stderr);
            return Err(err
                .lines()
                .rev()
                .find(|l| !l.trim().is_empty())
                .map(|l| format!("Couldn't read that subtitle track: {}", l.trim()))
                .unwrap_or_else(|| "Couldn't read that subtitle track.".into()));
        }
        Ok(String::from_utf8_lossy(&out.stdout).into_owned())
    })
    .await
    .map_err(|e| e.to_string())?
}

const EXPORT_EXTS: &[&str] = &["srt", "vtt", "ass", "ssa"];

fn export_ext(p: &Path) -> Option<String> {
    p.extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_ascii_lowercase())
        .filter(|e| EXPORT_EXTS.contains(&e.as_str()))
}

/// `out`, or `out` with a number added (`talk.en.2.srt`) if that's taken.
fn free_path(out: PathBuf) -> PathBuf {
    if !out.exists() {
        return out;
    }
    let (Some(dir), Some(stem), Some(ext)) = (
        out.parent(),
        out.file_stem().and_then(|s| s.to_str()),
        out.extension().and_then(|s| s.to_str()),
    ) else {
        return out;
    };
    (2..)
        .map(|n| dir.join(format!("{stem}.{n}.{ext}")))
        .find(|p| !p.exists())
        .unwrap_or(out)
}

/// Run `write` on temporary files beside `targets`, then move them into place.
/// When it fails, files already there are untouched and nothing is left over.
fn write_then_replace(
    targets: &[PathBuf],
    write: impl FnOnce(&[PathBuf]) -> Result<(), String>,
) -> Result<(), String> {
    static NEXT: AtomicU32 = AtomicU32::new(0);
    let temps: Vec<PathBuf> = targets
        .iter()
        .map(|t| {
            let n = NEXT.fetch_add(1, Ordering::Relaxed);
            // Same extension: FFmpeg picks the format from it.
            let ext = t.extension().and_then(|e| e.to_str()).unwrap_or("srt");
            t.with_file_name(format!(".focustube-{}-{n}.{ext}", std::process::id()))
        })
        .collect();
    let result = write(&temps).and_then(|_| {
        temps
            .iter()
            .zip(targets)
            .try_for_each(|(from, to)| fs::rename(from, to).map_err(|e| format!("Couldn't save the subtitles: {e}")))
    });
    if result.is_err() {
        for t in &temps {
            let _ = fs::remove_file(t);
        }
    }
    result
}

/// Write embedded subtitle streams to files in one pass over the video.
/// FFmpeg converts to whatever each output's extension says.
fn run_export(app: &AppHandle, video: &str, outputs: &[(u64, PathBuf)]) -> Result<(), String> {
    let targets: Vec<PathBuf> = outputs.iter().map(|(_, out)| out.clone()).collect();
    write_then_replace(&targets, |temps| {
        let mut cmd = tool_cmd(app, "ffmpeg").ok_or("FFmpeg isn't installed.")?;
        cmd.args(["-v", "error", "-nostdin", "-y", "-i"]).arg(video);
        for ((index, _), temp) in outputs.iter().zip(temps) {
            cmd.args(["-map", &format!("0:{index}")]).arg(temp);
        }
        let out = cmd.output().map_err(|e| e.to_string())?;
        if !out.status.success() {
            let err = String::from_utf8_lossy(&out.stderr);
            return Err(err
                .lines()
                .rev()
                .find(|l| !l.trim().is_empty())
                .map(|l| format!("Couldn't export the subtitles: {}", l.trim()))
                .unwrap_or_else(|| "Couldn't export the subtitles.".into()));
        }
        Ok(())
    })
}

/// Save one embedded subtitle stream to a path the user picked.
#[tauri::command]
pub async fn export_embedded_subtitle(app: AppHandle, path: String, index: u64, out: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let target = PathBuf::from(&out);
        if export_ext(&target).is_none() {
            return Err("Subtitles can be saved as .srt, .vtt or .ass.".into());
        }
        run_export(&app, &path, &[(index, target)])
    })
    .await
    .map_err(|e| e.to_string())?
}

#[derive(serde::Deserialize)]
pub struct ExportItem {
    index: u64,
    /// File name only, e.g. "talk.en.srt".
    name: String,
}

/// Save several embedded streams into a folder. Never overwrites: a taken
/// name gets a number. Returns the files written.
#[tauri::command]
pub async fn extract_embedded_subtitles(
    app: AppHandle,
    path: String,
    dir: String,
    items: Vec<ExportItem>,
) -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let dir = PathBuf::from(dir);
        if !dir.is_dir() {
            return Err("That folder doesn't exist.".into());
        }
        let mut outputs: Vec<(u64, PathBuf)> = vec![];
        for item in items {
            let name = Path::new(&item.name).file_name().ok_or("Bad file name")?;
            let mut target = free_path(dir.join(name));
            // Two tracks may want the same name in this batch.
            while outputs.iter().any(|(_, p)| *p == target) {
                let stem = target.file_stem().and_then(|s| s.to_str()).unwrap_or("subtitles").to_string();
                let ext = export_ext(&target).ok_or("Unsupported subtitle format")?;
                target = free_path(dir.join(format!("{stem}.{}.{ext}", item.index)));
            }
            if export_ext(&target).is_none() {
                return Err("Unsupported subtitle format".into());
            }
            outputs.push((item.index, target));
        }
        if outputs.is_empty() {
            return Ok(vec![]);
        }
        run_export(&app, &path, &outputs)?;
        Ok(outputs.into_iter().map(|(_, p)| p.to_string_lossy().into_owned()).collect())
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Save a subtitle file to a location the user picked (AI translations).
#[tauri::command]
pub fn save_subtitle_file(path: String, contents: String) -> Result<(), String> {
    if !is_subtitle(Path::new(&path)) {
        return Err("Subtitles can only be saved as .srt or .vtt.".into());
    }
    fs::write(&path, contents).map_err(|e| e.to_string())
}

/// Save exported notes. Limited to text formats so this can't be used to
/// overwrite arbitrary files.
#[tauri::command]
pub fn write_text_file(path: String, contents: String) -> Result<(), String> {
    let p = Path::new(&path);
    let ok = p
        .extension()
        .and_then(|e| e.to_str())
        .is_some_and(|e| e.eq_ignore_ascii_case("md") || e.eq_ignore_ascii_case("txt"));
    if !ok {
        return Err("Notes can only be saved as .md or .txt.".into());
    }
    fs::write(p, contents).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("focustube-subs-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn failed_export_keeps_the_old_file_and_leaves_nothing_behind() {
        let dir = temp_dir("failed");
        let (old, new) = (dir.join("talk.en.srt"), dir.join("talk.fr.srt"));
        fs::write(&old, "old subtitles").unwrap();
        let result = write_then_replace(&[old.clone(), new], |paths| {
            // FFmpeg empties its outputs first, then fails.
            for p in paths {
                fs::write(p, "").unwrap();
            }
            Err("boom".into())
        });
        assert_eq!(result, Err("boom".into()));
        assert_eq!(fs::read_to_string(&old).unwrap(), "old subtitles");
        assert_eq!(fs::read_dir(&dir).unwrap().count(), 1);
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn successful_export_replaces_the_old_file() {
        let dir = temp_dir("replaced");
        let target = dir.join("talk.en.srt");
        fs::write(&target, "old subtitles").unwrap();
        write_then_replace(&[target.clone()], |paths| {
            // FFmpeg picks the format from the extension.
            assert_eq!(paths[0].extension().unwrap(), "srt");
            fs::write(&paths[0], "new subtitles").map_err(|e| e.to_string())
        })
        .unwrap();
        assert_eq!(fs::read_to_string(&target).unwrap(), "new subtitles");
        assert_eq!(fs::read_dir(&dir).unwrap().count(), 1);
        fs::remove_dir_all(dir).unwrap();
    }
}
