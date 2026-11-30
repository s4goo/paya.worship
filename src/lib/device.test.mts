import assert from "node:assert/strict";
import test from "node:test";
import { classifyUserAgent } from "./device.ts";

test("phones stay phones in landscape user agents", () => {
  assert.equal(
    classifyUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15"),
    "phone",
  );
  assert.equal(
    classifyUserAgent("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36"),
    "phone",
  );
});

test("iPad and Android tablets are tablets even when the viewport is wide", () => {
  assert.equal(classifyUserAgent("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15"), "tablet");
  assert.equal(
    classifyUserAgent("Mozilla/5.0 (Linux; Android 14; SM-X910) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36"),
    "tablet",
  );
});

test("desktop browsers stay desktop", () => {
  assert.equal(
    classifyUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36"),
    "desktop",
  );
  assert.equal(
    classifyUserAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15"),
    "desktop",
  );
});
