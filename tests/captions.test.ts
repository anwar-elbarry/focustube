import assert from "node:assert/strict";
import { test } from "node:test";
import * as c from "../src/captions.ts";

const cue = (start: number, end: number, text: string) => ({ start, end, text });

test("a long line stays on screen after a shorter overlapping one ends", () => {
  const cues = [cue(1, 9, "Dialogue"), cue(2, 3, "Sign")];
  assert.equal(c.activeText(cues, 2.5), "Dialogue\nSign");
  assert.equal(c.activeText(cues, 5), "Dialogue");
  assert.equal(c.activeText(cues, 9), "");
  assert.equal(c.activeText(cues, 0.5), "");
});

test("layered copies of the same line are drawn once", () => {
  assert.equal(c.activeText([cue(1, 4, "Title"), cue(1, 4, "Title")], 2), "Title");
});

test("ASS override codes are not shown, ordinary braces are", () => {
  const srt = (text: string) => `1\n00:00:01,000 --> 00:00:02,000\n${text}\n`;
  assert.equal(c.parseSubtitles(srt('<font size="20"><b>{\\an8}SIGN</b></font>'))[0].text, "SIGN");
  assert.equal(c.parseSubtitles(srt("{laughs} Hello"))[0].text, "{laughs} Hello");
});

test("'hi' alone is Hindi, beside another language it means hearing impaired", () => {
  assert.deepEqual(c.parseTag("hi"), { lang: "hi", extras: [] });
  assert.deepEqual(c.parseTag("hi.forced"), { lang: "hi", extras: ["forced"] });
  assert.deepEqual(c.parseTag("hi.sdh"), { lang: "hi", extras: ["SDH"] });
  assert.deepEqual(c.parseTag("en.hi"), { lang: "en", extras: ["SDH"] });
  assert.deepEqual(c.parseTag("en.forced"), { lang: "en", extras: ["forced"] });
});

test("cues loaded for one track are never used for another", () => {
  const loaded = { key: "film.mkv|e:2", cues: [cue(0, 1, "English")] };
  assert.deepEqual(c.cuesFor(loaded, "film.mkv|e:2"), loaded.cues);
  assert.deepEqual(c.cuesFor(loaded, "film.mkv|e:3"), []);
  assert.deepEqual(c.cuesFor(null, "film.mkv|e:3"), []);
});

test("saved subtitle files include the timing adjustment", () => {
  const cues = [cue(1, 2, "Hi")];
  assert.match(c.subtitleFileText("a.ar.srt", cues, 2), /00:00:03,000 --> 00:00:04,000/);
  assert.match(c.subtitleFileText("a.ar.VTT", cues, 2), /^WEBVTT[^]*00:00:03\.000 --> 00:00:04\.000/);
});

test("a new translation replaces an older one in the same language right away", () => {
  const key = "film.mkv|ai:ar";
  const loaded = { key, cues: [cue(0, 1, "from English")] };
  const replaced = { id: "ai:ar", cues: [cue(0, 1, "from French")] };
  assert.deepEqual(c.shownCues(replaced, loaded, key), replaced.cues);
  assert.deepEqual(c.shownCues({ id: "ai:ar" }, loaded, key), loaded.cues);
  assert.deepEqual(c.shownCues(null, loaded, ""), []);
});

test("translating a translation is remembered per original track", () => {
  const viaEnglish = { id: "ai:ar", origin: c.translationOrigin({ id: "e:2" }, "ar") };
  const viaFrench = { id: "ai:ar", origin: c.translationOrigin({ id: "e:3" }, "ar") };
  assert.notEqual(c.translationOrigin(viaEnglish, "de"), c.translationOrigin(viaFrench, "de"));
  assert.equal(c.translationOrigin(viaEnglish, "de"), c.translationOrigin({ ...viaEnglish }, "de"));
});
