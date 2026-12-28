import type { IconType } from "react-icons";
import {
  RiAppleFill,
  RiDiscFill,
  RiDiscordFill,
  RiFacebookFill,
  RiGlobalLine,
  RiInstagramLine,
  RiMastodonFill,
  RiRadioLine,
  RiSoundcloudLine,
  RiSpotifyFill,
  RiTiktokFill,
  RiTwitchFill,
  RiTwitterXFill,
  RiYoutubeLine,
} from "react-icons/ri";

import { cn } from "@/components/ui/utils";
import { describeLink, type PlatformId } from "@/lib/platforms";

/**
 * The React half of platform detection — see `src/lib/platforms.ts` for the part that does
 * the work. Kept separate so the detection stays importable from a plain `node` test and
 * from server code without dragging an icon set along with it.
 *
 * Remix Icon has no mark for Bandcamp, Mixcloud, Resident Advisor or Beatport, so those
 * borrow a record or a radio. That's a deliberate stand-in, not an oversight: a wrong-brand
 * logo would be worse than an honest generic one, and these four are the platforms most
 * likely to need a hand-drawn mark later if we decide they're worth it.
 */
const ICONS: Readonly<Record<PlatformId, IconType>> = {
  instagram: RiInstagramLine,
  youtube: RiYoutubeLine,
  soundcloud: RiSoundcloudLine,
  spotify: RiSpotifyFill,
  bandcamp: RiDiscFill,
  mixcloud: RiRadioLine,
  residentadvisor: RiDiscFill,
  beatport: RiDiscFill,
  applemusic: RiAppleFill,
  tiktok: RiTiktokFill,
  facebook: RiFacebookFill,
  twitter: RiTwitterXFill,
  mastodon: RiMastodonFill,
  twitch: RiTwitchFill,
  discord: RiDiscordFill,
  other: RiGlobalLine,
};

export function platformIcon(platform: PlatformId): IconType {
  return ICONS[platform];
}

/** Just the mark, for callers that have already detected the platform themselves. */
export function PlatformIcon({
  platform,
  className,
}: {
  platform: PlatformId;
  className?: string;
}) {
  const Icon = ICONS[platform];
  return <Icon aria-hidden className={cn("size-full", className)} />;
}

/**
 * A finished link: hand it a URL and it works out the platform, the mark and the handle.
 *
 * Renders nothing at all for an unusable URL rather than an anchor to nowhere — a dead
 * link in the archive is worse than a missing one, and editors do paste half-copied text.
 */
export function PlatformLink({
  url,
  className,
  iconClassName,
  showHandle = true,
}: {
  url: string | null | undefined;
  className?: string;
  iconClassName?: string;
  showHandle?: boolean;
}) {
  const { platform, label, handle, href } = describeLink(url);
  if (!href) return null;

  const Icon = ICONS[platform];
  // Unrecognised hosts get the domain as their label, which is already the accessible name.
  const accessibleName = handle ? `${label} — ${handle}` : label;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={accessibleName}
      title={accessibleName}
      className={cn("inline-flex items-center gap-2", className)}
    >
      <Icon aria-hidden className={cn("size-5 shrink-0", iconClassName)} />
      {showHandle && <span className="truncate">{handle ?? label}</span>}
    </a>
  );
}
