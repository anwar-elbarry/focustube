/**
 * The letter a key press stands for, lowercase: what is printed on the key
 * (AZERTY, QWERTZ…), or its QWERTY position on non-Latin layouts.
 */
export function letterKey(e: { key: string; code: string }): string {
  if (/^[a-z]$/i.test(e.key)) return e.key.toLowerCase();
  return /^Key([A-Z])$/.exec(e.code)?.[1].toLowerCase() ?? "";
}

/** Elements that use letter keys themselves, so shortcuts must stay out. */
export function isTypingTarget(
  el: { tagName: string; type?: string; isContentEditable?: boolean } | null
): boolean {
  if (!el) return false;
  if (el.tagName === "INPUT") return el.type !== "range";
  return el.tagName === "TEXTAREA" || el.tagName === "SELECT" || !!el.isContentEditable;
}
