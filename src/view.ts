import { useEffect, useState } from "react";

// ---------- Video view: fit mode, aspect ratio and zoom ----------

export type FitMode = "fit" | "fill" | "stretch";
export type Aspect = "auto" | "16:9" | "4:3" | "21:9";
export type VideoView = { fit: FitMode; aspect: Aspect; zoom: number };

export const FIT_MODES: { id: FitMode; label: string; hint: string }[] = [
  { id: "fit", label: "Fit", hint: "Whole picture, with black bars" },
  { id: "fill", label: "Fill", hint: "Fill the window, crop the edges" },
  { id: "stretch", label: "Stretch", hint: "Fill the window, distort the picture" },
];
export const ASPECTS: Aspect[] = ["auto", "16:9", "4:3", "21:9"];
export const ZOOM = { min: 1, max: 3, step: 0.1 };

export const DEFAULT_VIEW: VideoView = { fit: "fit", aspect: "auto", zoom: 1 };
export const isDefaultView = (v: VideoView) => v.fit === "fit" && v.aspect === "auto" && v.zoom === 1;

const FIT_KEY = "focustube.view.fit";

/** The fit mode is remembered; aspect and zoom are per video. */
export function loadFit(): FitMode {
  try {
    const f = localStorage.getItem(FIT_KEY);
    return FIT_MODES.some((m) => m.id === f) ? (f as FitMode) : "fit";
  } catch {
    return "fit";
  }
}

export function saveFit(f: FitMode) {
  try {
    localStorage.setItem(FIT_KEY, f);
  } catch {
    /* ignore */
  }
}

export function clampZoom(z: number) {
  return Math.round(Math.min(ZOOM.max, Math.max(ZOOM.min, z)) * 10) / 10;
}

export function aspectRatio(a: Aspect, source: number): number {
  if (a === "auto") return source;
  const [w, h] = a.split(":").map(Number);
  return w / h;
}

type Size = { w: number; h: number };

function contain(W: number, H: number, a: number): Size {
  return W / H > a ? { w: H * a, h: H } : { w: W, h: W / a };
}

function cover(W: number, H: number, a: number): Size {
  return W / H > a ? { w: W, h: W / a } : { w: H * a, h: H };
}

/** Size of the (possibly cropped) picture in a W×H box, zoom included. */
export function pictureSize(W: number, H: number, sourceAspect: number, view: VideoView): Size {
  const a = aspectRatio(view.aspect, sourceAspect);
  const base = view.fit === "stretch" ? { w: W, h: H } : view.fit === "fill" ? cover(W, H, a) : contain(W, H, a);
  return { w: base.w * view.zoom, h: base.h * view.zoom };
}

const viewBoxSupported = typeof CSS !== "undefined" && CSS.supports?.("object-view-box", "inset(0%)");

/**
 * Inline style for a <video> with native controls. The element never grows
 * past the box (so its control bar stays on screen); whatever doesn't fit is
 * cropped with `object-view-box`.
 */
export function videoStyle(W: number, H: number, sourceAspect: number, view: VideoView): React.CSSProperties {
  const p = pictureSize(W, H, sourceAspect, view);
  if (!viewBoxSupported) {
    return { width: p.w, height: p.h, flex: "none", objectFit: "fill" };
  }
  const w = Math.min(p.w, W);
  const h = Math.min(p.h, H);
  const x = ((1 - w / p.w) / 2) * 100;
  const y = ((1 - h / p.h) / 2) * 100;
  return {
    width: w,
    height: h,
    flex: "none",
    objectFit: "fill",
    objectViewBox: `inset(${y.toFixed(3)}% ${x.toFixed(3)}%)`,
  } as React.CSSProperties;
}

/**
 * Inline style for the YouTube iframe. Its video is assumed 16:9 and can't
 * be reached inside the iframe, so the whole frame is scaled (its control
 * bar can end up cropped when zoomed in or filling).
 */
export function frameStyle(W: number, H: number, view: VideoView): React.CSSProperties {
  const yt = 16 / 9;
  const base = contain(W, H, yt);
  const p = pictureSize(W, H, yt, view);
  return {
    position: "absolute",
    left: (W - base.w) / 2,
    top: (H - base.h) / 2,
    width: base.w,
    height: base.h,
    transform: `scale(${p.w / base.w}, ${p.h / base.h})`,
  };
}

/**
 * Live size of the element `ref` is given to. A callback ref, so it follows
 * along when that element is replaced (e.g. after an error screen).
 */
export function useElementSize() {
  const [el, ref] = useState<HTMLElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      setSize((s) => (s.width === width && s.height === height ? s : { width, height }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return { ref, ...size };
}
