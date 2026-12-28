import "server-only";
import config from "@payload-config";
import { RichText } from "@payloadcms/richtext-lexical/react";
import { connection } from "next/server";
import { getPayload } from "payload";

import type { Event, Media } from "@/payload-types";
import { archiveLinks, youtubeId, type ArchiveEvent, type ArchiveImage } from "./archive.ts";
import { RUNNING_HOURS } from "./event-status.ts";

function toImage(media: number | Media | null | undefined, caption?: string | null) {
  if (!media || typeof media !== "object" || !media.url) return null;
  const image: ArchiveImage = { src: media.url, alt: media.alt };
  if (caption) image.caption = caption;
  return image;
}

function toArchiveEvent(event: Event): ArchiveEvent {
  const text = event.description;
  return {
    slug: event.slug || `event-${event.id}`,
    title: event.title,
    date: event.date,
    venue: event.venue?.trim() ?? "",
    city: event.city?.trim() ?? "",
    tags: (event.tags ?? []).map(({ tag }) => tag),
    lineup: (event.lineup ?? [])
      .map(({ artists, guestName }) => [
        ...(artists ?? []).flatMap((artist) => (typeof artist === "object" ? [artist.name] : [])),
        ...(guestName?.trim() ? [guestName.trim()] : []),
      ])
      .filter((names) => names.length > 0),
    description: text && text.root.children.length > 0 ? <RichText data={text} /> : null,
    cover: toImage(event.coverImage),
    photos: (event.gallery ?? []).flatMap(({ image, caption }) => toImage(image, caption) ?? []),
    videoId: youtubeId(event.aftermovieUrl),
    // No ticket link: these nights are over.
    links: archiveLinks([
      { url: event.aftermovieUrl },
      { url: event.instagramRecapUrl, title: "Instagram Recap" },
      ...(event.recordings ?? []).map(({ url, label }) => ({ url, title: label })),
      { url: event.residentAdvisorUrl },
      ...(event.promoMaterials ?? []).map(({ url }) => ({ url })),
    ]),
  };
}

/**
 * Everything that has happened, newest first. Filtered by date and not by the stored status,
 * which is only right on the day it was saved (see collections/Events.ts).
 */
export async function getArchiveEvents(): Promise<ArchiveEvent[]> {
  // The build has no database, and an event saved in the CMS should show up at once.
  await connection();
  const payload = await getPayload({ config });
  const over = new Date(Date.now() - RUNNING_HOURS * 60 * 60 * 1000).toISOString();
  const { docs } = await payload.find({
    collection: "events",
    where: {
      and: [{ date: { less_than: over } }, { status: { not_in: ["draft", "cancelled"] } }],
    },
    sort: ["-date", "-id"],
    depth: 1,
    pagination: false,
  });
  return docs.map(toArchiveEvent);
}
