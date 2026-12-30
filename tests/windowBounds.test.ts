import assert from "node:assert/strict";
import { test } from "node:test";
import { waitForSize } from "../src/windowBounds.ts";

const size = (width: number, height: number) => ({ width, height });
const noWait = async () => {};
const reader = (sizes: { width: number; height: number }[]) => {
  let i = 0;
  return async () => sizes[Math.min(i++, sizes.length - 1)];
};

test("waits through a slow full screen exit until the known size is back", async () => {
  const read = reader([size(1920, 1080), size(1920, 1080), size(1400, 800), size(854, 520)]);
  assert.deepEqual(await waitForSize(read, size(854, 520), noWait), size(854, 520));
});

test("without a known size, waits until it stops changing", async () => {
  const read = reader([size(1920, 1080), size(1400, 800), size(854, 520), size(854, 520)]);
  assert.deepEqual(await waitForSize(read, null, noWait), size(854, 520));
});

test("gives up instead of hanging when the size never comes back", async () => {
  assert.deepEqual(await waitForSize(reader([size(1920, 1080)]), size(854, 520), noWait), size(1920, 1080));
});
