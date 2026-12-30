import { useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Icon, icons } from "./Icon";
import { fileName } from "./LocalPlayer";
import { langName } from "./captions";

export type Placement = {
  lang: string;
  trackId: string;
  /** Where the .srt was written; null when saving failed. */
  savedPath: string | null;
  saveError?: string;
};

/** Shown when an AI translation is done: where should it appear? */
export default function SubtitlePlacement({
  placement,
  onPlace,
  onClose,
}: {
  placement: Placement;
  onPlace: (slot: "primary" | "secondary") => void;
  onClose: () => void;
}) {
  const { lang, savedPath, saveError } = placement;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="placement" role="dialog" aria-label="Translated subtitles ready">
      <div className="placement-head">
        <Icon d={icons.check} size={14} />
        <b>{langName(lang)} subtitles ready</b>
        <button className="toast-close" onClick={onClose} title="Close">
          <Icon d={icons.close} size={12} />
        </button>
      </div>
      {savedPath ? (
        <div className="placement-file">
          Saved as <span title={savedPath}>{fileName(savedPath)}</span>
          <button className="linkbtn" onClick={() => invoke("show_in_folder", { path: savedPath }).catch(() => {})}>
            Show in folder
          </button>
        </div>
      ) : (
        <div className="placement-file is-error">
          Couldn’t save the file{saveError ? ` (${saveError})` : ""} — still available until you close this video.
        </div>
      )}
      <div className="placement-label">Show them as</div>
      <div className="placement-actions">
        <button className="menu-chip is-primary" onClick={() => onPlace("primary")}>
          Main subtitles
        </button>
        <button className="menu-chip" onClick={() => onPlace("secondary")}>
          Second line
        </button>
        <button className="menu-chip" onClick={onClose}>
          Not now
        </button>
      </div>
    </div>
  );
}
