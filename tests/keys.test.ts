import assert from "node:assert/strict";
import { test } from "node:test";
import { isTypingTarget, letterKey } from "../src/keys.ts";

test("letter shortcuts follow the printed letter on AZERTY and QWERTZ", () => {
  assert.equal(letterKey({ key: "a", code: "KeyQ" }), "a");
  assert.equal(letterKey({ key: "z", code: "KeyW" }), "z");
  assert.equal(letterKey({ key: "z", code: "KeyY" }), "z");
  assert.equal(letterKey({ key: "q", code: "KeyA" }), "q");
});

test("non-Latin layouts fall back to the key position", () => {
  assert.equal(letterKey({ key: "ش", code: "KeyA" }), "a");
  assert.equal(letterKey({ key: "Enter", code: "Enter" }), "");
});

test("dropdowns and text fields keep their own keys, sliders don't", () => {
  assert.equal(isTypingTarget({ tagName: "SELECT" }), true);
  assert.equal(isTypingTarget({ tagName: "TEXTAREA" }), true);
  assert.equal(isTypingTarget({ tagName: "INPUT", type: "text" }), true);
  assert.equal(isTypingTarget({ tagName: "INPUT", type: "range" }), false);
  assert.equal(isTypingTarget({ tagName: "BUTTON" }), false);
  assert.equal(isTypingTarget(null), false);
});
