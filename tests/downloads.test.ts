import assert from "node:assert/strict";
import { test } from "node:test";
import * as d from "../src/downloads.ts";

test("only leaving an imported cookies.txt needs a confirmation", () => {
  assert.equal(d.removesImportedCookies("file", "off"), true);
  assert.equal(d.removesImportedCookies("file", "browser"), true);
  assert.equal(d.removesImportedCookies("file", "file"), false);
  assert.equal(d.removesImportedCookies("browser", "off"), false);
  assert.equal(d.removesImportedCookies("off", "browser"), false);
});

test("FFmpeg has manual instructions where the app can't install it", () => {
  assert.equal(d.ffmpegInstallHint("Mozilla/5.0 (Windows NT 10.0; Win64; x64)"), null);
  assert.match(d.ffmpegInstallHint("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)") ?? "", /brew install ffmpeg/);
  assert.match(d.ffmpegInstallHint("Mozilla/5.0 (X11; Linux x86_64)") ?? "", /package manager/);
});
