import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

// ---------- Parsing ----------

export type Cue = { start: number; end: number; text: string };

function toSeconds(stamp: string): number {
  // "01:02:03.450", "02:03.450" or SRT's "01:02:03,450"
  const parts = stamp.trim().replace(",", ".").split(":").map(Number);
  return parts.reduce((acc, n) => acc * 60 + n, 0);
}

const TIMING = /(\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{1,3}\s*-->\s*(\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{1,3}/;

function decodeEntities(s: string) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, " ");
}

/** Parses WebVTT or SRT into clean, non-overlapping-ish cues. */
export function parseSubtitles(raw: string): Cue[] {
  const blocks = raw.replace(/\r/g, "").split(/\n{2,}/);
  const cues: Cue[] = [];
  for (const block of blocks) {
    const lines = block.split("\n");
    const ti = lines.findIndex((l) => TIMING.test(l));
    if (ti < 0) continue;
    const [a, b] = lines[ti].split("-->");
    const start = toSeconds(a);
    const end = toSeconds(b.trim().split(/\s+/)[0]);
    const textLines = lines
      .slice(ti + 1)
      // Tags, and the ASS codes ("{\an8}") FFmpeg leaves in converted files.
      .map((l) => decodeEntities(l.replace(/<[^>]+>/g, "").replace(/\{\\[^}]*\}/g, "")).trim())
      .filter(Boolean);
    if (!textLines.length || end - start < 0.05) continue;
    cues.push({ start, end, text: textLines.join("\n") });
  }
  return dedupeRolling(cues);
}

/**
 * YouTube's auto-captions "roll": each cue repeats the previous line above
 * the new one. Keep only the new text so the transcript reads naturally.
 */
function dedupeRolling(cues: Cue[]): Cue[] {
  const out: Cue[] = [];
  for (const c of cues) {
    const prev = out[out.length - 1];
    let lines = c.text.split("\n");
    if (prev) {
      const prevLines = prev.text.split("\n");
      const last = prevLines[prevLines.length - 1];
      if (lines.length > 1 && lines[0] === last) lines = lines.slice(1);
      if (lines.join("\n") === prev.text) {
        prev.end = Math.max(prev.end, c.end);
        continue;
      }
    }
    out.push({ ...c, text: lines.join("\n") });
  }
  return out;
}

/**
 * Everything on screen at time t. Cues are sorted by start but can overlap
 * (a sign during a line of dialogue), and styled tracks layer copies of the
 * same text.
 */
export function activeText(cues: Cue[], t: number): string {
  const lines = new Set<string>();
  for (const c of cues) {
    if (c.start > t) break;
    if (t < c.end) lines.add(c.text);
  }
  return [...lines].join("\n");
}

/** The latest cue that has started (for transcript highlighting). */
export function lastStartedIndex(cues: Cue[], t: number): number {
  let lo = 0;
  let hi = cues.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (cues[mid].start <= t) {
      found = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return found;
}

// ---------- Tracks ----------

export type Track = {
  /** Stable id within the current source. */
  id: string;
  lang: string;
  label: string;
  auto: boolean;
  /** YouTube */
  url?: string | null;
  /** Local file */
  path?: string;
  /** Subtitle stream inside the local video (absolute stream index). */
  stream?: number;
  /** Embedded streams: source codec ("subrip", "ass", …) and flags. */
  codec?: string;
  forced?: boolean;
  sdh?: boolean;
  /** Generated in the app (AI translation): cues are already in hand. */
  cues?: Cue[];
  /** AI translations: which track they were made from, and the language. */
  origin?: string;
};

const displayNames = (() => {
  try {
    return new Intl.DisplayNames([navigator.language || "en"], { type: "language" });
  } catch {
    return null;
  }
})();

export function langName(code: string): string {
  if (!code) return "Subtitles";
  const base = code.replace(/-orig$/, "");
  try {
    return displayNames?.of(base) ?? code;
  } catch {
    return code;
  }
}

type RawYtTrack = { lang: string; name: string | null; auto: boolean; url: string | null };

function ytTracks(raw: RawYtTrack[]): Track[] {
  return raw.map((t) => ({
    id: `${t.auto ? "a" : "m"}:${t.lang}`,
    lang: t.lang,
    label: `${t.name || langName(t.lang)}${t.auto ? " (auto)" : ""}`,
    auto: t.auto,
    url: t.url,
  }));
}

type Sidecar = { path: string; tag: string };

const TAG_WORDS: Record<string, string> = { forced: "forced", sdh: "SDH", cc: "CC", hi: "SDH" };

/**
 * "en", "en.forced", "pt-BR.sdh", "en.2" → language + extras. "hi" means
 * hearing impaired beside another language ("en.hi"), otherwise Hindi.
 */
export function parseTag(tag: string): { lang: string; extras: string[] } {
  const parts = tag.split(".").filter(Boolean);
  const at = (test: (p: string) => boolean) => parts.findIndex((p) => test(p.toLowerCase()));
  let langAt = at((p) => !TAG_WORDS[p] && /^[a-z]{2,3}(-[a-z0-9]{2,8})?$/.test(p));
  if (langAt < 0) langAt = at((p) => p === "hi");
  const lang = parts[langAt] ?? "";
  const extras = parts.filter((_, i) => i !== langAt).map((p) => TAG_WORDS[p.toLowerCase()]).filter(Boolean);
  return { lang: normLang(lang), extras };
}

function fileTracks(found: Sidecar[]): Track[] {
  return found.map((f) => {
    const { lang, extras } = parseTag(f.tag);
    const name = lang ? langName(lang) : f.tag || "Subtitles";
    return {
      id: `f:${f.path}`,
      lang,
      label: extras.length ? `${name} (${extras.join(", ")})` : name,
      auto: false,
      path: f.path,
    };
  });
}

type RawEmbedded = {
  index: number;
  codec: string;
  lang: string;
  title: string | null;
  default: boolean;
  forced: boolean;
  hearingImpaired: boolean;
};
type EmbeddedSubs = { ffmpeg: boolean; tracks: RawEmbedded[]; imageTracks: number };

/** "eng" / "fre" (ISO 639-2, as MKV tags them) → "en" / "fr". */
function normLang(code: string): string {
  if (!code) return "";
  try {
    return Intl.getCanonicalLocales(code)[0] ?? code;
  } catch {
    return code;
  }
}

function embeddedTracks(subs: EmbeddedSubs): Track[] {
  // Forced tracks only cover signs / foreign lines: never pick them first.
  const sorted = [...subs.tracks].sort(
    (a, b) => Number(a.forced) - Number(b.forced) || Number(b.default) - Number(a.default)
  );
  return sorted.map((t) => {
    const lang = normLang(t.lang);
    const extras = [t.forced && "forced", t.hearingImpaired && "SDH"].filter(Boolean).join(", ");
    const name = t.title && t.title.toLowerCase() !== langName(lang).toLowerCase() ? t.title : null;
    const base = lang ? langName(lang) : name ?? `Track ${t.index}`;
    return {
      id: `e:${t.index}`,
      lang,
      label: `${base}${name && lang ? ` · ${name}` : ""}${extras ? ` (${extras})` : ""} — in video`,
      auto: false,
      stream: t.index,
      codec: t.codec,
      forced: t.forced,
      sdh: t.hearingImpaired,
    };
  });
}

/** Containers that can carry subtitle streams. */
const SUB_CONTAINERS = /\.(mkv|mp4|m4v|mov|webm)$/i;

/** Best track for a preferred language: manual > auto in that language. */
export function pickTrack(tracks: Track[], lang: string | null): Track | null {
  if (!tracks.length) return null;
  const base = (l: string) => l.toLowerCase().split("-")[0];
  if (lang) {
    const same = tracks.filter((t) => base(t.lang) === base(lang));
    const best = same.find((t) => !t.auto) ?? same.find((t) => t.lang.endsWith("-orig")) ?? same[0];
    if (best) return best;
  }
  return tracks.find((t) => !t.auto) ?? tracks.find((t) => t.lang.endsWith("-orig")) ?? tracks[0];
}

// ---------- Preferences ----------

export type CaptionPrefs = {
  enabled: boolean;
  lang: string | null;
  /** Second language for dual subtitles; null = off. */
  lang2: string | null;
  size: "s" | "m" | "l";
  background: boolean;
  position: "bottom" | "top";
  /** Which lines to show when a second language is chosen. */
  show: CaptionShow;
};

export type CaptionShow = "main" | "second" | "both";
export const CAPTION_SHOW: { id: CaptionShow; label: string }[] = [
  { id: "main", label: "Main" },
  { id: "second", label: "Second" },
  { id: "both", label: "Both" },
];

/** The lines actually drawn: one of them, or both. */
export function visibleLines(show: CaptionShow, hasSecond: boolean) {
  if (!hasSecond) return { main: true, second: false };
  return { main: show !== "second", second: show !== "main" };
}

const PREFS = "focustube.captions";
const DEFAULT_PREFS: CaptionPrefs = {
  enabled: false,
  lang: (navigator.language || "en").split("-")[0],
  lang2: null,
  size: "m",
  background: true,
  position: "bottom",
  show: "both",
};

export function loadCaptionPrefs(): CaptionPrefs {
  try {
    return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(PREFS) || "{}") };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function saveCaptionPrefs(p: CaptionPrefs) {
  try {
    localStorage.setItem(PREFS, JSON.stringify(p));
  } catch {
    /* ignore */
  }
}

// ---------- Loading ----------

export type CaptionSource =
  | { kind: "youtube"; videoId: string }
  | { kind: "file"; path: string }
  | null;

export type CaptionStatus = "idle" | "loading" | "ready" | "none" | "needs-setup" | "error";

/** What happened when looking for subtitles inside a local video. */
export type EmbeddedInfo = { needsFfmpeg: boolean; imageTracks: number };
const NO_EMBEDDED: EmbeddedInfo = { needsFfmpeg: false, imageTracks: 0 };

// Per-session caches: track lists per video, cue lists per track.
const trackCache = new Map<string, Promise<Track[]>>();
const cueCache = new Map<string, Promise<Cue[]>>();

function cached<T>(map: Map<string, Promise<T>>, key: string, load: () => Promise<T>): Promise<T> {
  let p = map.get(key);
  if (!p) {
    p = load();
    map.set(key, p);
    p.catch(() => map.delete(key));
  }
  return p;
}

async function loadTracks(src: NonNullable<CaptionSource>): Promise<{ tracks: Track[]; embedded: EmbeddedInfo }> {
  if (src.kind === "youtube") {
    const tracks = await cached(trackCache, `yt:${src.videoId}`, () =>
      invoke<RawYtTrack[]>("subtitle_tracks", { videoId: src.videoId }).then(ytTracks)
    );
    return { tracks, embedded: NO_EMBEDDED };
  }
  // Sidecar files can appear (e.g. a download just finished): don't cache.
  const [sidecars, inside] = await Promise.all([
    invoke<Sidecar[]>("find_sidecar_subtitles", { path: src.path }).then(fileTracks),
    SUB_CONTAINERS.test(src.path)
      ? invoke<EmbeddedSubs>("embedded_subtitles", { path: src.path }).catch(() => null)
      : Promise.resolve(null),
  ]);
  return {
    tracks: [...sidecars, ...(inside ? embeddedTracks(inside) : [])],
    embedded: inside ? { needsFfmpeg: !inside.ffmpeg, imageTracks: inside.imageTracks } : NO_EMBEDDED,
  };
}

function loadCues(src: NonNullable<CaptionSource>, track: Track): Promise<Cue[]> {
  if (track.cues) return Promise.resolve(track.cues);
  const key = src.kind === "youtube" ? `yt:${src.videoId}:${track.id}` : `${src.path}|${track.id}`;
  return cached(cueCache, key, () =>
    (track.stream != null && src.kind === "file"
      ? invoke<string>("extract_embedded_subtitle", { path: src.path, index: track.stream })
      : track.path
      ? invoke<string>("read_subtitle_file", { path: track.path })
      : invoke<string>("fetch_subtitle", {
          videoId: (src as { videoId: string }).videoId,
          lang: track.lang,
          auto: track.auto,
          url: track.url ?? null,
        })
    ).then(parseSubtitles)
  );
}

type LoadedCues = { key: string; cues: Cue[] } | null;
const NO_CUES: Cue[] = [];

/** The loaded cues, only if they belong to the track `key` names. */
export function cuesFor(loaded: LoadedCues, key: string): Cue[] {
  return loaded?.key === key ? loaded.cues : NO_CUES;
}

/**
 * The cues to use for a track. Generated tracks carry their own, so a new
 * translation shows at once even when it replaces one with the same id.
 */
export function shownCues(track: Pick<Track, "id" | "cues"> | null, loaded: LoadedCues, key: string): Cue[] {
  return track?.cues ?? cuesFor(loaded, key);
}

/** Identifies a translation of `source` into `lang`, through any translations before it. */
export function translationOrigin(source: Pick<Track, "id" | "origin">, lang: string): string {
  return `${source.origin ?? source.id}|${lang}`;
}

/**
 * Tracks and cues for the current video. Only does work while `active`
 * (captions, transcript or strip mode are in use). `toolsReady`: yt-dlp is
 * installed (YouTube), or FFmpeg is (local files).
 */
export function useCaptions(
  source: CaptionSource,
  active: boolean,
  toolsReady: boolean,
  prefs: CaptionPrefs
) {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [extra, setExtra] = useState<Track[]>([]);
  const [embedded, setEmbedded] = useState<EmbeddedInfo>(NO_EMBEDDED);
  const [status, setStatus] = useState<CaptionStatus>("idle");
  const [error, setError] = useState("");
  const [primaryId, setPrimaryId] = useState<string | null>(null);
  const [secondaryId, setSecondaryId] = useState<string | null>(null);
  // Kept with the track they belong to: while another track loads, its
  // predecessor's lines must not be shown, saved or translated.
  const [loaded, setLoaded] = useState<LoadedCues>(null);
  const [loaded2, setLoaded2] = useState<LoadedCues>(null);
  /** Bumped when the track list was (re)loaded. */
  const [listRev, setListRev] = useState(0);
  const srcKey = source ? (source.kind === "youtube" ? source.videoId : source.path) : "";
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  // New video: forget the previous video's tracks.
  useEffect(() => {
    setTracks([]);
    setExtra([]);
    setEmbedded(NO_EMBEDDED);
    setPrimaryId(null);
    setSecondaryId(null);
    setLoaded(null);
    setLoaded2(null);
    setStatus("idle");
  }, [srcKey]);

  // Track list.
  useEffect(() => {
    if (!source || !active) return;
    if (source.kind === "youtube" && !toolsReady) {
      setStatus("needs-setup");
      return;
    }
    let cancelled = false;
    setStatus("loading");
    loadTracks(source)
      .then(({ tracks: list, embedded: info }) => {
        if (cancelled) return;
        setTracks(list);
        setEmbedded(info);
        const p = prefsRef.current;
        const first = pickTrack(list, p.lang);
        setPrimaryId((cur) => cur ?? first?.id ?? null);
        const second = p.lang2 ? pickTrack(list.filter((t) => t.id !== first?.id), p.lang2) : null;
        setSecondaryId((cur) => cur ?? (second && second.lang.split("-")[0] === p.lang2 ? second.id : null));
        if (!list.length) setStatus("none");
        setListRev((r) => r + 1);
      })
      .catch((e) => {
        if (cancelled) return;
        setError(String(e));
        setStatus("error");
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [srcKey, active, toolsReady]);

  const all = [...tracks, ...extra];
  const primary = all.find((t) => t.id === primaryId) ?? null;
  const secondary = all.find((t) => t.id === secondaryId) ?? null;
  const cueKey = (t: Track | null) => (t ? `${srcKey}|${t.id}` : "");
  const cues = shownCues(primary, loaded, cueKey(primary));
  const cues2 = shownCues(secondary, loaded2, cueKey(secondary));

  // Cues for the chosen tracks.
  useEffect(() => {
    if (!source || !active || !primary) {
      setLoaded(null);
      return;
    }
    let cancelled = false;
    setStatus("loading");
    loadCues(source, primary)
      .then((c) => {
        if (cancelled) return;
        setLoaded({ key: cueKey(primary), cues: c });
        setStatus(c.length ? "ready" : "none");
      })
      .catch((e) => {
        if (cancelled) return;
        setError(String(e));
        setStatus("error");
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [srcKey, active, primary?.id, listRev]);

  useEffect(() => {
    if (!source || !active || !secondary) {
      setLoaded2(null);
      return;
    }
    let cancelled = false;
    loadCues(source, secondary)
      .then((c) => !cancelled && setLoaded2({ key: cueKey(secondary), cues: c }))
      .catch(() => !cancelled && setLoaded2(null));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [srcKey, active, secondary?.id]);

  /** Add a subtitle file the user picked and switch to it. */
  function addFile(path: string) {
    const name = path.split(/[\\/]/).pop() ?? path;
    const track: Track = { id: `f:${path}`, lang: "", label: name, auto: false, path };
    setExtra((x) => [...x.filter((t) => t.id !== track.id), track]);
    setPrimaryId(track.id);
  }

  /**
   * Add a track whose cues are already in hand: an AI translation (shown as
   * the second line) or subtitles found online (shown as the main line).
   */
  function addGenerated(track: Track, slot: "primary" | "secondary" | null = "secondary") {
    setExtra((x) => [...x.filter((t) => t.id !== track.id), track]);
    if (slot === "primary") setPrimaryId(track.id);
    else if (slot === "secondary") setSecondaryId(track.id);
  }

  return {
    tracks: all,
    embedded,
    status,
    error,
    primary,
    secondary,
    cues,
    cues2,
    setPrimaryId,
    setSecondaryId,
    addFile,
    addGenerated,
  };
}

export type Captions = ReturnType<typeof useCaptions>;

/** Polls the player's clock while something needs it. */
export function usePlayerTime(playerRef: React.MutableRefObject<any>, active: boolean) {
  const [time, setTime] = useState(0);
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => {
      const now = playerRef.current?.getCurrentTime?.();
      if (typeof now === "number" && Number.isFinite(now)) setTime(now);
    }, 200);
    return () => clearInterval(t);
  }, [active, playerRef]);
  return time;
}

// ---------- Writing ----------

function stamp(sec: number, sep: "," | "."): string {
  const ms = Math.max(0, Math.round(sec * 1000));
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const pad = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)}${sep}${pad(ms % 1000, 3)}`;
}

export function cuesToSrt(cues: Cue[]): string {
  return cues.map((c, i) => `${i + 1}\n${stamp(c.start, ",")} --> ${stamp(c.end, ",")}\n${c.text}\n`).join("\n");
}

/** Cues moved later by `delay` seconds (earlier when negative). */
export function shiftCues(cues: Cue[], delay: number): Cue[] {
  if (!delay) return cues;
  return cues
    .map((c) => ({ ...c, start: c.start + delay, end: c.end + delay }))
    .filter((c) => c.end > 0)
    .map((c) => ({ ...c, start: Math.max(0, c.start) }));
}

/** "talk.en.forced.srt"-style tag for a track: what players expect. */
export function trackFileTag(t: Track): string {
  return [t.lang || (t.stream != null ? `track${t.stream}` : "subs"), t.forced && "forced", t.sdh && "sdh"]
    .filter(Boolean)
    .join(".");
}

export function cuesToVtt(cues: Cue[]): string {
  const body = cues.map((c) => `${stamp(c.start, ".")} --> ${stamp(c.end, ".")}\n${c.text}\n`).join("\n");
  return `WEBVTT\n\n${body}`;
}

/** Contents of a subtitle file named `path`, with the timing adjustment applied. */
export function subtitleFileText(path: string, cues: Cue[], delay: number): string {
  const shifted = shiftCues(cues, delay);
  return /\.vtt$/i.test(path) ? cuesToVtt(shifted) : cuesToSrt(shifted);
}

export const formatStamp = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
};
