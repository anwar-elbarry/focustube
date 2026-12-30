import { CaptionPrefs, Cue, activeText, visibleLines } from "./captions";

/** FocusTube's own caption renderer, drawn over the player. */
export default function CaptionOverlay({
  cues,
  cues2,
  time,
  prefs,
  strip,
  loading,
}: {
  cues: Cue[];
  cues2: Cue[];
  time: number;
  prefs: CaptionPrefs;
  /** Caption strip mode: fills the whole (tiny) window. */
  strip?: boolean;
  loading?: boolean;
}) {
  const show = visibleLines(prefs.show, cues2.length > 0);
  const line1 = show.main ? activeText(cues, time) : "";
  const line2 = show.second ? activeText(cues2, time) : "";

  if (strip) {
    return (
      <div className="caption-strip" data-tauri-drag-region>
        {line1 || line2 ? (
          <>
            {line1 && <p className="cap-line" data-tauri-drag-region>{line1}</p>}
            {line2 && <p className="cap-line is-second" data-tauri-drag-region>{line2}</p>}
          </>
        ) : (
          <p className="cap-line is-idle" data-tauri-drag-region>
            {loading || cues.length || cues2.length ? "…" : "No captions for this video"}
          </p>
        )}
      </div>
    );
  }

  if (!line1 && !line2) return null;
  return (
    <div
      className={`caption-overlay is-${prefs.position} size-${prefs.size} ${prefs.background ? "has-bg" : ""}`}
      aria-live="off"
    >
      {line1 && <span className="cap-line">{line1}</span>}
      {line2 && <span className="cap-line is-second">{line2}</span>}
    </div>
  );
}
