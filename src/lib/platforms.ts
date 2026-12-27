/**
 * Works out which platform a URL belongs to, so editors don't have to tell us.
 *
 * The archive and the artist pages both collect links that are "an Instagram post", "a
 * YouTube set", "the RA listing". Asking an editor to pick that from a dropdown next to
 * the URL they just pasted is asking them to restate something the URL already says — and
 * every restatement is a chance to pick the wrong one. `Artists.ts` currently has exactly
 * that dropdown; this module is what replaces it.
 *
 * Deliberately free of React and of any dependency, so it runs server-side, client-side
 * and in a plain `node` test run. Icons map onto these ids in `PlatformIcon.tsx`, which is
 * where the React-only part lives.
 */

export type PlatformId =
  | "instagram"
  | "youtube"
  | "soundcloud"
  | "spotify"
  | "bandcamp"
  | "mixcloud"
  | "residentadvisor"
  | "beatport"
  | "applemusic"
  | "tiktok"
  | "facebook"
  | "twitter"
  | "mastodon"
  | "twitch"
  | "discord"
  | "other";

type PlatformSpec = {
  /** Shown to people. */
  label: string;
  /**
   * Registrable domains this platform owns. Matched as the whole host or as a suffix after
   * a dot — never as a substring, which would let `instagram.com.example.net` pass as
   * Instagram.
   */
  hosts: readonly string[];
  /**
   * Pulls a human-readable handle out of the path. Returns null when the platform's URLs
   * carry an opaque id instead of a name (Spotify, Beatport) — a 22-character base62 blob
   * is worse than no handle at all.
   */
  handle?: (url: URL) => string | null;
};

/** First path segment, ignoring empty segments from leading or doubled slashes. */
function segments(url: URL): string[] {
  return url.pathname.split("/").filter(Boolean);
}

/** `@name` for platforms that use it, bare `name` otherwise — normalised to a leading `@`. */
function atHandle(name: string | undefined): string | null {
  if (!name) return null;
  const bare = name.replace(/^@+/, "");
  return bare ? `@${bare}` : null;
}

export const PLATFORMS: Readonly<Record<PlatformId, PlatformSpec>> = {
  instagram: {
    label: "Instagram",
    hosts: ["instagram.com", "instagr.am"],
    // Post and reel URLs name the post, not the account, so they get no handle.
    handle: (url) => {
      const [first] = segments(url);
      if (!first || ["p", "reel", "reels", "tv", "stories", "explore"].includes(first)) return null;
      return atHandle(first);
    },
  },
  youtube: {
    label: "YouTube",
    hosts: ["youtube.com", "youtu.be", "youtube-nocookie.com"],
    handle: (url) => {
      const segs = segments(url);
      const named = segs.find((s) => s.startsWith("@"));
      if (named) return atHandle(named);
      if (segs[0] === "c" || segs[0] === "user") return atHandle(segs[1]);
      return null; // /watch, /embed, /shorts and bare youtu.be ids name a video
    },
  },
  soundcloud: {
    label: "SoundCloud",
    hosts: ["soundcloud.com", "snd.sc", "on.soundcloud.com"],
    // soundcloud.com/<artist>[/<track>] — the first segment is always the account.
    handle: (url) => atHandle(segments(url)[0]),
  },
  spotify: {
    label: "Spotify",
    hosts: ["spotify.com", "spotify.link"],
    handle: () => null, // /artist/<base62 id> — nothing readable to show
  },
  bandcamp: {
    label: "Bandcamp",
    hosts: ["bandcamp.com"],
    // Artists live on a subdomain: shoegaze.bandcamp.com/album/x
    handle: (url) => {
      const sub = url.hostname.toLowerCase().replace(/\.bandcamp\.com$/, "");
      return sub && sub !== "bandcamp.com" && sub !== "www" ? atHandle(sub) : null;
    },
  },
  mixcloud: {
    label: "Mixcloud",
    hosts: ["mixcloud.com"],
    handle: (url) => atHandle(segments(url)[0]),
  },
  residentadvisor: {
    label: "Resident Advisor",
    hosts: ["ra.co", "residentadvisor.net"],
    // ra.co/dj/<name>, ra.co/promoters/<id>, ra.co/events/<id>
    handle: (url) => {
      const segs = segments(url);
      return segs[0] === "dj" ? atHandle(segs[1]) : null;
    },
  },
  beatport: { label: "Beatport", hosts: ["beatport.com"], handle: () => null },
  applemusic: {
    label: "Apple Music",
    hosts: ["music.apple.com"],
    handle: () => null, // /<region>/artist/<name>/<id> — the id is the real key
  },
  tiktok: {
    label: "TikTok",
    hosts: ["tiktok.com"],
    handle: (url) => {
      const first = segments(url)[0];
      return first?.startsWith("@") ? atHandle(first) : null;
    },
  },
  facebook: {
    label: "Facebook",
    hosts: ["facebook.com", "fb.com", "fb.me"],
    handle: (url) => {
      const first = segments(url)[0];
      if (!first || ["events", "groups", "pages", "profile.php", "share"].includes(first)) {
        return null;
      }
      return atHandle(first);
    },
  },
  twitter: {
    label: "X",
    hosts: ["x.com", "twitter.com"],
    handle: (url) => {
      const segs = segments(url);
      if (!segs[0] || ["i", "home", "search", "hashtag"].includes(segs[0])) return null;
      return atHandle(segs[0]);
    },
  },
  mastodon: {
    label: "Mastodon",
    hosts: ["mastodon.social", "mastodon.online"],
    handle: (url) => atHandle(segments(url)[0]),
  },
  twitch: { label: "Twitch", hosts: ["twitch.tv"], handle: (url) => atHandle(segments(url)[0]) },
  discord: {
    label: "Discord",
    hosts: ["discord.gg", "discord.com", "discordapp.com"],
    handle: () => null,
  },
  other: { label: "Link", hosts: [] },
};

/**
 * Parses a URL the way an editor is likely to have typed it: with or without a scheme,
 * with or without `www.`, possibly with stray whitespace. Returns null if it still isn't a
 * usable http(s) URL, so callers can tell "not a link" from "a link we don't recognise".
 */
export function parseLinkUrl(input: string | null | undefined): URL | null {
  const raw = input?.trim();
  if (!raw) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (!url.hostname.includes(".")) return null; // "localhost", typos like "instagram"
  return url;
}

/** True when `host` is `domain` itself or a subdomain of it. Never a substring match. */
function hostMatches(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

/** Host with a leading `www.` or `m.` removed — those never distinguish a platform. */
function normaliseHost(url: URL): string {
  return url.hostname.toLowerCase().replace(/^(www|m)\./, "");
}

export function detectPlatform(input: string | null | undefined): PlatformId {
  const url = parseLinkUrl(input);
  if (!url) return "other";
  const host = normaliseHost(url);

  // Longest host first, so music.apple.com wins over any future apple.com entry.
  const candidates = (Object.entries(PLATFORMS) as [PlatformId, PlatformSpec][])
    .flatMap(([id, spec]) => spec.hosts.map((h) => [id, h] as const))
    .sort((a, b) => b[1].length - a[1].length);

  for (const [id, domain] of candidates) {
    if (hostMatches(host, domain)) return id;
  }
  return "other";
}

export type DescribedLink = {
  /** Which platform, or `"other"` when we don't recognise the host. */
  platform: PlatformId;
  /** Display name for the platform — the site's own domain when it's unrecognised. */
  label: string;
  /** `@name` where the URL carries a readable one, otherwise null. */
  handle: string | null;
  /** The URL, normalised with a scheme. Null when the input isn't a usable link. */
  href: string | null;
};

/**
 * The one call a component needs: hand it whatever the editor typed, get back everything
 * needed to render the link.
 */
export function describeLink(input: string | null | undefined): DescribedLink {
  const url = parseLinkUrl(input);
  if (!url) {
    return { platform: "other", label: PLATFORMS.other.label, handle: null, href: null };
  }

  const platform = detectPlatform(input);
  const spec = PLATFORMS[platform];
  const handle = spec.handle?.(url) ?? null;

  return {
    platform,
    // An unrecognised host is more useful labelled by its own domain than by "Link".
    label: platform === "other" ? normaliseHost(url) : spec.label,
    handle,
    href: url.toString(),
  };
}
