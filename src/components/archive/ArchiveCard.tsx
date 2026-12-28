import { Fragment } from "react";

import { PlatformIcon } from "@/components/social/PlatformIcon";
import { PLATFORMS } from "@/lib/platforms";
import { shortDate, type ArchiveEvent } from "@/lib/archive";
import { HoloImage } from "./Holo";

/** The names of one slot. Several names played together, so they are joined by a b2b. */
export function Slot({ names }: { names: string[] }) {
  return names.map((name, i) => (
    <Fragment key={i}>
      {i > 0 && <span className="archive-b2b"> b2b </span>}
      {name}
    </Fragment>
  ));
}

export function ArchiveCard({
  event,
  active,
  eager,
  onOpen,
}: {
  event: ArchiveEvent;
  active: boolean;
  eager: boolean;
  onOpen: (slug: string) => void;
}) {
  const platforms = [...new Set(event.links.map(({ platform }) => platform))];

  return (
    <li className="archive-event" data-event={event.slug} data-active={active || undefined}>
      <article className="archive-card">
        <HoloImage
          image={event.cover}
          eager={eager}
          sizes="(max-width: 759px) 45vw, min(20rem, 24vw)"
        />
        <dl>
          <div>
            <dt>Date</dt>
            <dd>
              <time dateTime={event.date.slice(0, 10)}>{shortDate(event.date)}</time>
            </dd>
          </div>
          {event.venue && (
            <div>
              <dt>Venue</dt>
              <dd>{event.venue}</dd>
            </div>
          )}
          {event.city && (
            <div>
              <dt>City</dt>
              <dd>{event.city}</dd>
            </div>
          )}
        </dl>
        <div className="archive-card-name">
          <h3>
            {/* A real link, so it can be copied and opened in a new tab. It covers the card. */}
            <a
              href={`#${event.slug}`}
              onClick={(click) => {
                if (click.metaKey || click.ctrlKey || click.shiftKey) return;
                click.preventDefault();
                onOpen(event.slug);
              }}
            >
              {event.title}
            </a>
          </h3>
          {event.lineup.length > 0 && (
            <p>
              {event.lineup.map((names, i) => (
                <Fragment key={i}>
                  {i > 0 && ", "}
                  <Slot names={names} />
                </Fragment>
              ))}
            </p>
          )}
        </div>
        {(event.tags.length > 0 || platforms.length > 0) && (
          <footer>
            <span>{event.tags.join(", ")}</span>
            <span className="archive-card-platforms">
              {platforms.map((platform) => (
                <span key={platform} title={PLATFORMS[platform].label}>
                  <PlatformIcon platform={platform} className="size-[1.15rem]" />
                  <span className="sr-only">{PLATFORMS[platform].label}</span>
                </span>
              ))}
            </span>
          </footer>
        )}
      </article>
    </li>
  );
}
