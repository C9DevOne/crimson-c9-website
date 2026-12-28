import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  archiveLinks,
  filterEvents,
  longDate,
  youtubeId,
  type ArchiveEvent,
  type ArchiveFilter,
} from "../src/lib/archive.ts";

const event = (slug: string, date: string, more: Partial<ArchiveEvent> = {}): ArchiveEvent => ({
  slug,
  title: slug,
  date: `${date}T12:00:00.000Z`,
  venue: "",
  city: "",
  tags: [],
  lineup: [],
  description: null,
  cover: null,
  photos: [],
  videoId: null,
  links: [],
  ...more,
});

const events = [
  event("Warehouse", "2026-11-14", { city: "Cologne", lineup: [["Artist A"], ["Artist C"]] }),
  event("Garden", "2026-08-22", { city: "Aachen", lineup: [["Artist A", "Müller"]] }),
  event("First Club", "2025-01-01", { city: "Aachen", tags: ["Techno"] }),
];
const all: ArchiveFilter = { query: "", year: "", city: "", newestFirst: true };
const find = (filter: Partial<ArchiveFilter>) =>
  filterEvents(events, { ...all, ...filter }).map(({ slug }) => slug);

describe("filterEvents", () => {
  it("searches every field, ignoring case, accents and word order", () => {
    assert.deepEqual(find({ query: "muller" }), ["Garden"]);
    assert.deepEqual(find({ query: "techno CLUB" }), ["First Club"]);
    assert.deepEqual(find({ query: "november" }), ["Warehouse"]);
  });

  it("treats a full artist name as one term", () => {
    assert.deepEqual(find({ query: "artist c" }), ["Warehouse"]);
  });

  it("combines year, city and order", () => {
    assert.deepEqual(find({ city: "Aachen", newestFirst: false }), ["First Club", "Garden"]);
    assert.deepEqual(find({ city: "Aachen", year: "2026" }), ["Garden"]);
  });

  it("leaves the original list alone when reversing", () => {
    find({ newestFirst: false });
    assert.equal(events[0].slug, "Warehouse");
  });
});

describe("youtubeId", () => {
  it("reads every form of a YouTube link", () => {
    for (const url of [
      "https://www.youtube.com/watch?v=abcdefghijk&t=3",
      "youtu.be/abcdefghijk",
      "https://youtube.com/shorts/abcdefghijk",
      "https://www.youtube-nocookie.com/embed/abcdefghijk",
    ]) {
      assert.equal(youtubeId(url), "abcdefghijk", url);
    }
  });

  it("refuses other hosts and channel pages", () => {
    assert.equal(youtubeId("https://evil.example/watch?v=abcdefghijk"), null);
    assert.equal(youtubeId("https://www.youtube.com/@crimson"), null);
    assert.equal(youtubeId(null), null);
  });
});

describe("archiveLinks", () => {
  it("drops empty, unsafe and repeated links and keeps a title from the CMS", () => {
    const links = archiveLinks([
      { url: "https://soundcloud.com/a/b", title: "Closing set" },
      { url: "https://soundcloud.com/a/b" },
      { url: "javascript:alert(1)" },
      { url: null },
    ]);
    assert.deepEqual(
      links.map(({ label, platform }) => [label, platform]),
      [["Closing set", "soundcloud"]],
    );
  });
});

describe("longDate", () => {
  it("shows the stored day in every time zone", () => {
    assert.equal(longDate("2025-07-19T12:00:00.000Z"), "Saturday, 19 July 2025");
  });
});
