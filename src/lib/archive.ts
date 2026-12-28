import type { ReactNode } from "react";
import { describeLink, parseLinkUrl, type PlatformId } from "./platforms.ts";

/**
 * What `/archive` works with: an event from the CMS, reduced to what the page shows. No Payload
 * import here, so the browser can use it too. The query lives in `archive-events.tsx`.
 */
export type ArchiveImage = { src: string; alt: string; caption?: string };
export type ArchiveLink = { href: string; label: string; platform: PlatformId };

export type ArchiveEvent = {
  slug: string;
  title: string;
  /** ISO date. The CMS stores a day as 12:00 UTC, so always format it in UTC. */
  date: string;
  venue: string;
  city: string;
  tags: string[];
  /** One entry per slot. Several names in one slot played together. */
  lineup: string[][];
  description: ReactNode;
  cover: ArchiveImage | null;
  photos: ArchiveImage[];
  /** YouTube id of the aftermovie, if it is one we can play here. */
  videoId: string | null;
  links: ArchiveLink[];
};

export type ArchiveFilter = { query: string; year: string; city: string; newestFirst: boolean };

export const eventYear = (event: Pick<ArchiveEvent, "date">) => event.date.slice(0, 4);

/**
 * Put together from single parts: browsers and Node disagree on the punctuation of a complete
 * British date ("Saturday, 19" or "Saturday 19", "Sep" or "Sept"), and the page is rendered on
 * both sides.
 */
const part = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(new Date(iso));
const dayMonthYear = (iso: string, month: "short" | "long") =>
  [part(iso, { day: "numeric" }), part(iso, { month }), part(iso, { year: "numeric" })].join(" ");
export const shortDate = (iso: string) => dayMonthYear(iso, "short");
export const longDate = (iso: string) =>
  `${part(iso, { weekday: "long" })}, ${dayMonthYear(iso, "long")}`;

/** Lower case without accents, so "muller" finds "Müller". */
const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/**
 * Every word has to appear somewhere in the event. A complete artist name counts as one term:
 * otherwise "Artist C" would match every event that has any word containing a "c".
 */
export function filterEvents(events: ArchiveEvent[], filter: ArchiveFilter): ArchiveEvent[] {
  const query = plain(filter.query.trim());
  const isArtist = events.some((e) => e.lineup.flat().some((name) => plain(name) === query));
  const words = isArtist ? [query] : query.split(/\s+/).filter(Boolean);

  const found = events.filter((event) => {
    if (filter.year && eventYear(event) !== filter.year) return false;
    if (filter.city && event.city !== filter.city) return false;
    if (words.length === 0) return true;
    const text = plain(
      [
        event.title,
        event.venue,
        event.city,
        longDate(event.date),
        ...event.tags,
        ...event.lineup.flat(),
      ].join(" "),
    );
    return words.every((word) => text.includes(word));
  });
  // Events arrive newest first; reversing keeps two events on the same day in order.
  return filter.newestFirst ? found : found.reverse();
}

/** The video id from any of the ways YouTube writes a link, or null for everything else. */
export function youtubeId(input: string | null | undefined): string | null {
  const url = parseLinkUrl(input);
  if (!url || describeLink(input).platform !== "youtube") return null;
  const [first, second] = url.pathname.split("/").filter(Boolean);
  const id =
    url.hostname.toLowerCase().replace(/^www\./, "") === "youtu.be"
      ? first
      : ["embed", "shorts", "live", "v"].includes(first)
        ? second
        : url.searchParams.get("v");
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}

/** Drops unusable and repeated links. A title from the CMS wins over the platform's name. */
export function archiveLinks(
  inputs: { url: string | null | undefined; title?: string | null }[],
): ArchiveLink[] {
  const links = new Map<string, ArchiveLink>();
  for (const { url, title } of inputs) {
    const { href, label, platform } = describeLink(url);
    if (href && !links.has(href))
      links.set(href, { href, label: title?.trim() || label, platform });
  }
  return [...links.values()];
}
