/**
 * Run with `npm test` (Node's own test runner — no test framework is installed, and this
 * needs none). Covers the cases that actually come up when an editor pastes a link, plus
 * the host-matching rule, which is the one place a sloppy implementation turns into a
 * security problem rather than a cosmetic one.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { describeLink, detectPlatform, parseLinkUrl } from "../src/lib/platforms.ts";

describe("detectPlatform", () => {
  it("recognises the platforms the collective actually uses", () => {
    const cases: [string, string][] = [
      ["https://instagram.com/crimsonc9", "instagram"],
      ["https://www.youtube.com/@CrimsonC9", "youtube"],
      ["https://youtu.be/dQw4w9WgXcQ", "youtube"],
      ["https://www.youtube-nocookie.com/embed/abc", "youtube"],
      ["https://soundcloud.com/crimsonc9/some-set", "soundcloud"],
      ["https://open.spotify.com/artist/4gzpq5DPGxSnKTe4SA8HAU", "spotify"],
      ["https://shoegaze.bandcamp.com/album/x", "bandcamp"],
      ["https://www.mixcloud.com/someone/a-mix/", "mixcloud"],
      ["https://ra.co/dj/crimsonc9", "residentadvisor"],
      ["https://www.residentadvisor.net/dj/someone", "residentadvisor"],
      ["https://music.apple.com/de/artist/x/123", "applemusic"],
      ["https://www.tiktok.com/@crimsonc9", "tiktok"],
      ["https://x.com/crimsonc9", "twitter"],
      ["https://twitter.com/crimsonc9", "twitter"],
    ];
    for (const [url, expected] of cases) {
      assert.equal(detectPlatform(url), expected, url);
    }
  });

  it("accepts what editors really paste: no scheme, m./www., trailing junk", () => {
    assert.equal(detectPlatform("instagram.com/crimsonc9"), "instagram");
    assert.equal(detectPlatform("  https://m.youtube.com/@CrimsonC9  "), "youtube");
    assert.equal(
      detectPlatform("https://soundcloud.com/crimsonc9?utm_source=x#t=10"),
      "soundcloud",
    );
  });

  it("does not match a lookalike host by substring", () => {
    // The whole reason host matching is suffix-based and not `includes()`.
    assert.equal(detectPlatform("https://instagram.com.phish.example/crimsonc9"), "other");
    assert.equal(detectPlatform("https://notinstagram.com/x"), "other");
    assert.equal(detectPlatform("https://evil.example/?u=https://instagram.com/x"), "other");
  });

  it("falls back to 'other' for anything unparseable or non-http", () => {
    for (const bad of [
      "",
      "   ",
      null,
      undefined,
      "not a url",
      "instagram",
      "javascript:alert(1)",
      "mailto:a@b.de",
    ]) {
      assert.equal(detectPlatform(bad), "other", String(bad));
    }
  });
});

describe("parseLinkUrl", () => {
  it("rejects non-http schemes rather than normalising them", () => {
    assert.equal(parseLinkUrl("javascript:alert(1)"), null);
    assert.equal(parseLinkUrl("ftp://example.com/x"), null);
  });

  it("adds a scheme when one is missing", () => {
    assert.equal(parseLinkUrl("instagram.com/x")?.protocol, "https:");
  });
});

describe("describeLink", () => {
  it("pulls the account name out of the path", () => {
    assert.equal(describeLink("https://instagram.com/crimsonc9").handle, "@crimsonc9");
    assert.equal(describeLink("https://www.youtube.com/@CrimsonC9").handle, "@CrimsonC9");
    assert.equal(describeLink("https://soundcloud.com/crimsonc9/a-set").handle, "@crimsonc9");
    assert.equal(describeLink("https://shoegaze.bandcamp.com/album/x").handle, "@shoegaze");
    assert.equal(describeLink("https://ra.co/dj/crimsonc9").handle, "@crimsonc9");
    assert.equal(describeLink("https://www.tiktok.com/@crimsonc9").handle, "@crimsonc9");
    assert.equal(describeLink("https://youtube.com/c/SomeChannel").handle, "@SomeChannel");
  });

  it("returns no handle when the URL names a post or an opaque id", () => {
    // A post URL is not an account; showing "@p" or a base62 blob would be worse than nothing.
    assert.equal(describeLink("https://www.instagram.com/p/Cxyz123/").handle, null);
    assert.equal(describeLink("https://www.instagram.com/reel/Cxyz123/").handle, null);
    assert.equal(describeLink("https://www.youtube.com/watch?v=dQw4w9WgXcQ").handle, null);
    assert.equal(describeLink("https://youtu.be/dQw4w9WgXcQ").handle, null);
    assert.equal(
      describeLink("https://open.spotify.com/artist/4gzpq5DPGxSnKTe4SA8HAU").handle,
      null,
    );
    assert.equal(describeLink("https://ra.co/events/1234567").handle, null);
    assert.equal(describeLink("https://x.com/i/status/1").handle, null);
  });

  it("labels an unknown host by its own domain, not as 'Link'", () => {
    const d = describeLink("https://klubnacht.example.org/lineup");
    assert.equal(d.platform, "other");
    assert.equal(d.label, "klubnacht.example.org");
    assert.equal(d.href, "https://klubnacht.example.org/lineup");
  });

  it("reports an unusable input as having no href", () => {
    const d = describeLink("not a url");
    assert.equal(d.href, null);
    assert.equal(d.platform, "other");
  });
});
