"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

import { createArchiveDragon, type ArchiveDragon as Dragon, type DragonAnchor } from "./dragon";
import { loadGsap, prefersReducedMotion } from "./gsap";

/** Scrolling this fast, in pixels per second, spreads the blades as far as they go. */
const FULL_FLARE = 5000;

function measure(page: HTMLElement): DragonAnchor[] {
  const top = page.getBoundingClientRect().top;
  return [...page.querySelectorAll<HTMLElement>("[data-event]")].map((element) => {
    const box = element.getBoundingClientRect();
    return { key: element.dataset.event ?? "", y: box.top - top + box.height / 2 };
  });
}

/** The event the reader is looking at. Near the end of the page the last ones get their turn. */
function eventInView(page: HTMLElement, anchors: DragonAnchor[]): string | null {
  const top = page.getBoundingClientRect().top;
  const range = Math.max(1, page.offsetHeight - window.innerHeight);
  const progress = Math.max(0, Math.min(1, -top / range));
  const line = -top + window.innerHeight * (0.55 - 0.4 * progress ** 8);
  let best: DragonAnchor | null = null;
  for (const anchor of anchors) {
    if (!best || Math.abs(anchor.y - line) < Math.abs(best.y - line)) best = anchor;
  }
  return best?.key ?? null;
}

/**
 * Draws the dragon behind the event list and keeps it moving. Decoration only: hidden from
 * screen readers, still under `prefers-reduced-motion`, and still if GSAP does not load.
 *
 * `events` are the slugs from top to bottom. The positions come from the elements marked
 * `data-event` next to it, so the list decides where the dragon goes, never the reverse.
 */
export function ArchiveDragon({
  events,
  onActive,
}: {
  events: string[];
  onActive: (slug: string | null) => void;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const dragon = useRef<Dragon | null>(null);
  const anchors = useRef<DragonAnchor[]>([]);
  const size = useRef({ width: 0, height: 0 });
  const order = events.join("|");

  useLayoutEffect(() => {
    // Not a ref from the parent: React attaches that one only after this effect has run.
    const root = svg.current?.parentElement;
    if (!root || !svg.current) return;
    dragon.current ??= createArchiveDragon(svg.current);

    const draw = () => {
      const before = anchors.current;
      const sizeBefore = size.current;
      anchors.current = measure(root);
      size.current = { width: root.clientWidth, height: root.offsetHeight };
      // Sorting shows the same events the other way round. The dragon stays as it is.
      const sameEvents =
        before.length === anchors.current.length &&
        before.length > 0 &&
        before.every(({ key }) => anchors.current.some((anchor) => anchor.key === key));
      const sameSize =
        sizeBefore.width === size.current.width &&
        Math.abs(sizeBefore.height - size.current.height) < 2;
      if (sameEvents && sameSize) dragon.current?.rename(anchors.current.map(({ key }) => key));
      else dragon.current?.build(anchors.current, size.current);
      const active = eventInView(root, anchors.current);
      dragon.current?.highlight(active);
      onActive(active);
    };

    draw();
    // Late fonts and a turned phone both move the list.
    const observer = new ResizeObserver(() => {
      if (root.clientWidth !== size.current.width || root.offsetHeight !== size.current.height) {
        draw();
      }
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, [order, onActive]);

  useEffect(() => {
    const root = svg.current?.parentElement;
    if (!root) return;
    let stopped = false;
    let stop = () => {};

    loadGsap()
      .then(({ gsap, ScrollTrigger }) => {
        if (stopped) return;
        let speed = 0;
        let active: string | null = null;

        const trigger = ScrollTrigger.create({
          trigger: root,
          start: 0,
          end: "max",
          onUpdate: (self) => {
            speed = Math.max(speed, Math.abs(self.getVelocity()));
          },
        });

        const tick = (_time: number, delta: number) => {
          const next = eventInView(root, anchors.current);
          if (next !== active) {
            active = next;
            dragon.current?.highlight(next);
            onActive(next);
          }
          if (document.hidden || prefersReducedMotion()) return;
          const seconds = Math.min(delta / 1000, 0.05);
          speed *= Math.pow(0.05, seconds); // the blades close again within about a second
          const top = -root.getBoundingClientRect().top;
          dragon.current?.advance(
            seconds,
            { top, bottom: top + window.innerHeight },
            speed / FULL_FLARE,
          );
        };
        gsap.ticker.add(tick);
        stop = () => {
          gsap.ticker.remove(tick);
          trigger.kill();
        };
      })
      .catch(() => {
        // Nothing to repair: the still dragon from the layout effect is the fallback.
      });

    return () => {
      stopped = true;
      stop();
    };
  }, [onActive]);

  return (
    <svg ref={svg} aria-hidden="true" focusable="false" className="archive-dragon">
      <defs>
        <linearGradient id="dragon-fire" x1="0.1" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor="var(--brand-crimson)" />
          <stop offset="0.3" stopColor="var(--glow-crimson)" />
          <stop offset="0.55" stopColor="var(--glow-accent)" />
          <stop offset="0.72" stopColor="var(--brand-accent)" />
          <stop offset="1" stopColor="var(--brand-crimson)" />
        </linearGradient>
        <linearGradient id="dragon-ash" x1="0.1" y1="0" x2="0.7" y2="1">
          <stop
            offset="0"
            stopColor="color-mix(in srgb, var(--brand-crimson) 45%, var(--background))"
          />
          <stop
            offset="0.55"
            stopColor="color-mix(in srgb, var(--brand-crimson) 88%, var(--background))"
          />
          <stop
            offset="1"
            stopColor="color-mix(in srgb, var(--brand-crimson) 38%, var(--background))"
          />
        </linearGradient>
        <linearGradient id="dragon-steel" x1="0" y1="0" x2="1" y2="0.9">
          <stop
            offset="0"
            stopColor="color-mix(in srgb, var(--foreground) 24%, var(--background))"
          />
          <stop
            offset="0.5"
            stopColor="color-mix(in srgb, var(--foreground) 13%, var(--background))"
          />
          <stop
            offset="1"
            stopColor="color-mix(in srgb, var(--foreground) 19%, var(--background))"
          />
        </linearGradient>
        <linearGradient id="dragon-steel-head" x1="1" y1="0" x2="0" y2="0.3">
          <stop
            offset="0"
            stopColor="color-mix(in srgb, var(--foreground) 25%, var(--background))"
          />
          <stop
            offset="1"
            stopColor="color-mix(in srgb, var(--foreground) 13%, var(--background))"
          />
        </linearGradient>
      </defs>
    </svg>
  );
}
