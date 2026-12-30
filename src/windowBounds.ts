type Size = { width: number; height: number };

// Rounding between logical and physical pixels can be off by one or two.
const same = (a: Size, b: Size) => Math.abs(a.width - b.width) <= 2 && Math.abs(a.height - b.height) <= 2;
const pause = () => new Promise<void>((done) => setTimeout(done, 100));

/**
 * Wait for the window to finish resizing: until it has the `target` size, or
 * (target unknown) until it stops changing. Leaving full screen is animated
 * on macOS, so the size read right away is still the full-screen one. Gives
 * up after about two seconds and returns the last size.
 */
export async function waitForSize<S extends Size>(
  read: () => Promise<S>,
  target: Size | null,
  wait: () => Promise<void> = pause
): Promise<S> {
  let last = await read();
  for (let i = 0; i < 20; i++) {
    if (target && same(last, target)) return last;
    await wait();
    const next = await read();
    if (!target && same(last, next)) return next;
    last = next;
  }
  return last;
}
