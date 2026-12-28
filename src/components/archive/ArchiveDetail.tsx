"use client";

import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Play, X } from "lucide-react";
import Image from "next/image";
import { useLayoutEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import { PlatformIcon } from "@/components/social/PlatformIcon";
import { longDate, type ArchiveEvent } from "@/lib/archive";
import { Slot } from "./ArchiveCard";
import { HoloImage } from "./Holo";
import { ROUNDS, useEndlessPages } from "./use-endless-pages";

type Neighbour = Pick<ArchiveEvent, "slug" | "title"> | undefined;

export function ArchiveDetail({
  event,
  previous,
  next,
  onGo,
  onClose,
}: {
  event: ArchiveEvent;
  previous: Neighbour;
  next: Neighbour;
  onGo: (slug: string) => void;
  onClose: () => void;
}) {
  const hasMedia = event.videoId !== null || event.photos.length > 0;
  const { scroller, tabs, rest, current, turn, handlers } = useEndlessPages(hasMedia);
  const [playing, setPlaying] = useState(false);
  // Leaving the media page stops the film: it would keep playing out of sight.
  if (playing && rest % 2 === 0) setPlaying(false);

  const pages = Array.from({ length: hasMedia ? ROUNDS * 2 : 1 }, (_, i) => {
    const usable = i === rest;
    return i % 2 === 0 ? (
      <Page key={i} label="Overview" className="archive-overview" usable={usable}>
        <Overview event={event} />
      </Page>
    ) : (
      <Page key={i} label="Media" className="archive-media" usable={usable}>
        <Media event={event} playing={playing && usable} onPlay={() => setPlaying(true)} />
      </Page>
    );
  });

  return (
    <div
      className="archive-panel"
      onKeyDown={(key) => {
        if (!hasMedia || (key.key !== "ArrowLeft" && key.key !== "ArrowRight")) return;
        key.preventDefault();
        turn(key.key === "ArrowRight" ? 1 : -1);
      }}
    >
      <button type="button" className="archive-close" aria-label="Close" onClick={onClose}>
        <X aria-hidden />
      </button>

      <div className="archive-pages" ref={scroller} {...handlers}>
        {pages}
      </div>

      <div className="archive-bar">
        {hasMedia ? (
          <div className="archive-tabs" ref={tabs}>
            <span className="archive-tab-line" aria-hidden>
              <span data-bar />
              <span data-bar />
            </span>
            {["Overview", "Media"].map((name, page) => (
              <button
                key={name}
                type="button"
                aria-current={current === page || undefined}
                onClick={() => current !== page && turn(page - current)}
              >
                {name}
              </button>
            ))}
          </div>
        ) : (
          <span />
        )}
        <div className="archive-neighbours">
          {previous && (
            <button type="button" onClick={() => onGo(previous.slug)} title={previous.title}>
              <ArrowUp aria-hidden />
              <span>Previous event</span>
            </button>
          )}
          {next && (
            <button type="button" onClick={() => onGo(next.slug)} title={next.title}>
              <ArrowDown aria-hidden />
              <span>Next event</span>
            </button>
          )}
        </div>
        {hasMedia && (
          <div className="archive-turn">
            <button type="button" aria-label="Page to the left" onClick={() => turn(-1)}>
              <ChevronLeft aria-hidden />
            </button>
            <button type="button" aria-label="Page to the right" onClick={() => turn(1)}>
              <ChevronRight aria-hidden />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Page({
  label,
  className,
  usable,
  children,
}: {
  label: string;
  className: string;
  usable: boolean;
  children: ReactNode;
}) {
  const page = useRef<HTMLElement>(null);

  /** Fades the lower edge while there is more to read below it. */
  const fade = () => {
    const el = page.current;
    if (!el) return;
    el.toggleAttribute("data-more", el.scrollHeight - el.clientHeight - el.scrollTop > 6);
  };
  useLayoutEffect(fade);

  return (
    <section
      ref={page}
      aria-label={label}
      aria-hidden={!usable || undefined}
      inert={!usable}
      data-usable={usable || undefined}
      className={`archive-page ${className}`}
      onScroll={fade}
    >
      {children}
    </section>
  );
}

function Overview({ event }: { event: ArchiveEvent }) {
  const place = [event.venue, event.city].filter(Boolean).join(", ");
  return (
    <>
      <div className="archive-column">
        <HoloImage image={event.cover} eager sizes="(max-width: 759px) 100vw, 38rem" />
        {event.lineup.length > 0 && (
          <div className="archive-lineup">
            <h3>Lineup</h3>
            <ol data-columns={event.lineup.length > 1 || undefined}>
              {event.lineup.map((names, i) => (
                <li key={i}>
                  <Slot names={names} />
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
      <div className="archive-column">
        <h2 tabIndex={-1}>{event.title}</h2>
        <dl>
          <dt>Date</dt>
          <dd>
            <time dateTime={event.date.slice(0, 10)}>{longDate(event.date)}</time>
          </dd>
          {place && (
            <>
              <dt>Venue</dt>
              <dd>{place}</dd>
            </>
          )}
          {event.tags.length > 0 && (
            <>
              <dt>Tags</dt>
              <dd>{event.tags.join(", ")}</dd>
            </>
          )}
        </dl>
        {event.description && (
          <div>
            <h3>Infos</h3>
            <div className="archive-text">{event.description}</div>
          </div>
        )}
        {event.links.length > 0 && (
          <div>
            <h3>Links</h3>
            <ul className="archive-links">
              {event.links.map(({ href, label, platform }) => (
                <li key={href}>
                  <a href={href} target="_blank" rel="noopener noreferrer" draggable={false}>
                    <PlatformIcon platform={platform} className="size-5 shrink-0" />
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </>
  );
}

function Media({
  event,
  playing,
  onPlay,
}: {
  event: ArchiveEvent;
  playing: boolean;
  onPlay: () => void;
}) {
  return (
    <>
      {event.videoId &&
        (playing ? (
          <iframe
            className="archive-video"
            src={`https://www.youtube-nocookie.com/embed/${event.videoId}?autoplay=1&rel=0`}
            title={`Aftermovie: ${event.title}`}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
          />
        ) : (
          // Nothing reaches YouTube before this click: the privacy text promises it.
          <button type="button" className="archive-video" onClick={onPlay}>
            {event.cover && (
              <Image src={event.cover.src} alt="" fill sizes="(max-width: 759px) 100vw, 42rem" />
            )}
            <span className="archive-play">
              <Play aria-hidden />
              Play aftermovie
            </span>
            <small>Loads from YouTube only after you click</small>
          </button>
        ))}
      {event.photos.length > 0 && (
        <div className="archive-photos" data-many={event.photos.length > 4 || undefined}>
          {event.photos.map((photo, i) => (
            <figure key={i}>
              <Image
                src={photo.src}
                alt={photo.alt}
                fill
                sizes="(max-width: 759px) 50vw, 32rem"
                draggable={false}
              />
              {photo.caption && <figcaption>{photo.caption}</figcaption>}
            </figure>
          ))}
        </div>
      )}
    </>
  );
}
