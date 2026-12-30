//! YouTube sign-in for yt-dlp. When YouTube asks to "confirm you're not a
//! bot" (or for age-restricted videos) yt-dlp needs the user's YouTube
//! cookies, read either from a browser or from an exported cookies.txt:
//! https://github.com/yt-dlp/yt-dlp/wiki/FAQ#how-do-i-pass-cookies-to-yt-dlp
//! An imported file is copied into the app's config folder and never reaches
//! the page.

use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU32, Ordering};
use tauri::{AppHandle, Manager};

/// Browsers yt-dlp's `--cookies-from-browser` understands.
const BROWSERS: &[&str] = &[
    "brave", "chrome", "chromium", "edge", "firefox", "opera", "safari", "vivaldi", "whale",
];
const MAX_FILE: u64 = 8 * 1024 * 1024;

#[derive(Serialize, Deserialize, Default, Clone, Copy, PartialEq)]
#[serde(rename_all = "lowercase")]
enum Source {
    #[default]
    Off,
    Browser,
    File,
}

#[derive(Serialize, Deserialize, Default)]
struct Stored {
    source: Source,
    browser: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PublicConfig {
    source: Source,
    browser: String,
    /// YouTube cookies in the imported file (0 unless `source` is "file").
    cookie_count: usize,
}

fn config_dir(app: &AppHandle) -> Result<PathBuf, String> {
    app.path().app_config_dir().map_err(|e| e.to_string())
}

fn settings_path(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(config_dir(app)?.join("youtube-cookies.json"))
}

fn file_path(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(config_dir(app)?.join("youtube-cookies.txt"))
}

/// Where running yt-dlp processes keep their copies of the imported file.
fn jar_dir(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(config_dir(app)?.join("cookie-jars"))
}

fn load(app: &AppHandle) -> Stored {
    settings_path(app)
        .ok()
        .and_then(|p| fs::read_to_string(p).ok())
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

fn write_private(path: &Path, bytes: &[u8]) -> Result<(), String> {
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    fs::write(path, bytes).map_err(|e| e.to_string())?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(path, fs::Permissions::from_mode(0o600));
    }
    Ok(())
}

fn store(app: &AppHandle, s: &Stored) -> Result<(), String> {
    write_private(
        &settings_path(app)?,
        &serde_json::to_vec_pretty(s).map_err(|e| e.to_string())?,
    )?;
    // Don't keep someone's session cookies around once they aren't used.
    if s.source != Source::File {
        let _ = fs::remove_file(file_path(app)?);
        clean_up(app);
    }
    Ok(())
}

/// Netscape-format cookie lines for youtube.com.
fn youtube_cookies(text: &str) -> usize {
    text.lines()
        .map(|l| l.strip_prefix("#HttpOnly_").unwrap_or(l))
        .filter(|l| !l.starts_with('#'))
        .filter_map(|l| {
            let fields: Vec<&str> = l.trim_end_matches('\r').split('\t').collect();
            (fields.len() == 7).then(|| fields[0].trim_start_matches('.'))
        })
        .filter(|domain| *domain == "youtube.com" || domain.ends_with(".youtube.com"))
        .count()
}

fn public(app: &AppHandle, s: &Stored) -> PublicConfig {
    let cookie_count = match s.source {
        Source::File => file_path(app)
            .ok()
            .and_then(|p| fs::read_to_string(p).ok())
            .map_or(0, |t| youtube_cookies(&t)),
        _ => 0,
    };
    PublicConfig { source: s.source, browser: s.browser.clone(), cookie_count }
}

/// A private copy of the imported cookies for one yt-dlp process, deleted on
/// drop. yt-dlp rewrites its cookie file when it exits, so sharing one file
/// would let parallel or killed processes corrupt it, and would bring it back
/// after sign-in is turned off.
pub(crate) struct CookieJar(PathBuf);

impl CookieJar {
    fn copy(from: &Path, dir: &Path) -> Result<Self, String> {
        static NEXT: AtomicU32 = AtomicU32::new(0);
        let n = NEXT.fetch_add(1, Ordering::Relaxed);
        let bytes = fs::read(from).map_err(|e| e.to_string())?;
        let jar = CookieJar(dir.join(format!("{}-{n}.txt", std::process::id())));
        write_private(&jar.0, &bytes)?;
        Ok(jar)
    }
}

impl Drop for CookieJar {
    fn drop(&mut self) {
        let _ = fs::remove_file(&self.0);
    }
}

/// Delete copies left behind by an earlier run that didn't exit cleanly.
fn remove_stale_jars(dir: &Path) {
    let ours = format!("{}-", std::process::id());
    let Ok(entries) = fs::read_dir(dir) else { return };
    for entry in entries.filter_map(Result::ok) {
        if !entry.file_name().to_string_lossy().starts_with(&ours) {
            let _ = fs::remove_file(entry.path());
        }
    }
}

pub(crate) fn clean_up(app: &AppHandle) {
    if let Ok(dir) = jar_dir(app) {
        remove_stale_jars(&dir);
    }
}

/// Extra yt-dlp arguments for the chosen sign-in method. The jar, if any,
/// must outlive the process.
pub(crate) fn args(app: &AppHandle) -> Result<(Vec<String>, Option<CookieJar>), String> {
    let s = load(app);
    Ok(match s.source {
        Source::Browser if BROWSERS.contains(&s.browser.as_str()) => {
            (vec!["--cookies-from-browser".into(), s.browser], None)
        }
        Source::File => match file_path(app) {
            Ok(p) if p.is_file() => {
                let jar = CookieJar::copy(&p, &jar_dir(app)?)?;
                (vec!["--cookies".into(), jar.0.display().to_string()], Some(jar))
            }
            _ => (vec![], None),
        },
        _ => (vec![], None),
    })
}

#[tauri::command]
pub fn cookies_get_config(app: AppHandle) -> PublicConfig {
    public(&app, &load(&app))
}

#[tauri::command]
pub fn cookies_use_browser(app: AppHandle, browser: String) -> Result<PublicConfig, String> {
    if !BROWSERS.contains(&browser.as_str()) {
        return Err(format!("Reading cookies from “{browser}” isn't supported."));
    }
    let s = Stored { source: Source::Browser, browser };
    store(&app, &s)?;
    Ok(public(&app, &s))
}

#[tauri::command]
pub fn cookies_import_file(app: AppHandle, path: String) -> Result<PublicConfig, String> {
    let len = fs::metadata(&path).map_err(|e| e.to_string())?.len();
    if len > MAX_FILE {
        return Err("That file is too large to be a cookies.txt export.".into());
    }
    let bytes = fs::read(&path).map_err(|e| e.to_string())?;
    let mut text = String::from_utf8_lossy(&bytes).into_owned();
    if youtube_cookies(&text) == 0 {
        return Err(
            "No YouTube cookies found. Export cookies.txt (Netscape format) while signed in to youtube.com."
                .into(),
        );
    }
    if !text.starts_with("# Netscape HTTP Cookie File") && !text.starts_with("# HTTP Cookie File") {
        text.insert_str(0, "# Netscape HTTP Cookie File\n");
    }
    write_private(&file_path(&app)?, text.as_bytes())?;
    let s = Stored { source: Source::File, browser: String::new() };
    store(&app, &s)?;
    Ok(public(&app, &s))
}

#[tauri::command]
pub fn cookies_off(app: AppHandle) -> Result<PublicConfig, String> {
    let s = Stored::default();
    store(&app, &s)?;
    Ok(public(&app, &s))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("focustube-cookies-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn each_process_gets_its_own_cookie_copy() {
        let dir = temp_dir("own-copy");
        let master = dir.join("master.txt");
        fs::write(&master, "original").unwrap();
        let a = CookieJar::copy(&master, &dir.join("jars")).unwrap();
        let b = CookieJar::copy(&master, &dir.join("jars")).unwrap();
        assert_ne!(a.0, b.0);
        // yt-dlp rewrites its file on exit, or is killed halfway through.
        fs::write(&a.0, "").unwrap();
        assert_eq!(fs::read_to_string(&master).unwrap(), "original");
        assert_eq!(fs::read_to_string(&b.0).unwrap(), "original");
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn cookie_copy_is_deleted_when_the_process_is_done() {
        let dir = temp_dir("deleted");
        let master = dir.join("master.txt");
        fs::write(&master, "original").unwrap();
        let jar = CookieJar::copy(&master, &dir.join("jars")).unwrap();
        let path = jar.0.clone();
        assert!(path.exists());
        drop(jar);
        assert!(!path.exists());
        assert!(master.exists());
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn copies_left_by_a_crash_are_removed_but_live_ones_stay() {
        let dir = temp_dir("stale");
        let master = dir.join("master.txt");
        fs::write(&master, "original").unwrap();
        let jars = dir.join("jars");
        fs::create_dir_all(&jars).unwrap();
        let left_over = jars.join("0-1.txt");
        fs::write(&left_over, "secret").unwrap();
        let live = CookieJar::copy(&master, &jars).unwrap();
        remove_stale_jars(&jars);
        assert!(!left_over.exists());
        assert!(live.0.exists());
        drop(live);
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn counts_only_youtube_lines() {
        let text = "# Netscape HTTP Cookie File\n\
            .youtube.com\tTRUE\t/\tTRUE\t0\tSID\tabc\n\
            #HttpOnly_.youtube.com\tTRUE\t/\tTRUE\t0\tHSID\tdef\r\n\
            .google.com\tTRUE\t/\tTRUE\t0\tSID\tghi\n\
            .notyoutube.com\tTRUE\t/\tTRUE\t0\tX\ty\n\
            # comment\n";
        assert_eq!(youtube_cookies(text), 2);
        assert_eq!(youtube_cookies("{\"cookies\": []}"), 0);
    }
}
