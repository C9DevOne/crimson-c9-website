import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isTooLarge, MAX_IMAGE_BYTES, renamed, shrunkSize } from "../src/lib/upload-limit.ts";

describe("isTooLarge", () => {
  it("only asks about images at or above the limit", () => {
    assert.equal(isTooLarge({ size: MAX_IMAGE_BYTES - 1, type: "image/jpeg" }), false);
    assert.equal(isTooLarge({ size: MAX_IMAGE_BYTES, type: "image/jpeg" }), true);
    assert.equal(isTooLarge({ size: MAX_IMAGE_BYTES * 9, type: "video/mp4" }), false);
  });
});

describe("shrunkSize", () => {
  it("keeps the proportions, never enlarges and never reaches zero", () => {
    assert.deepEqual(shrunkSize(8192, 4096), { width: 4096, height: 2048 });
    assert.deepEqual(shrunkSize(3000, 6000), { width: 2048, height: 4096 });
    assert.deepEqual(shrunkSize(800, 600), { width: 800, height: 600 });
    assert.deepEqual(shrunkSize(90000, 1), { width: 4096, height: 1 });
  });
});

describe("renamed", () => {
  it("gives the file the ending of its new format", () => {
    assert.equal(renamed("night.final.PNG", "image/jpeg"), "night.final.jpg");
    assert.equal(renamed("logo", "image/webp"), "logo.webp");
  });
});
