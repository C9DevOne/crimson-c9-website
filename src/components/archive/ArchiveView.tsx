"use client";

import { ArrowUpDown, Search } from "lucide-react";
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { flushSync } from "react-dom";

import { ArchiveDragon } from "@/components/animations/archive-dragon/ArchiveDragon";
import { loadedGsap, prefersReducedMotion } from "@/components/animations/archive-dragon/gsap";
import { eventYear, filterEvents, type ArchiveEvent, type ArchiveFilter } from "@/lib/archive";
import { ArchiveCard } from "./ArchiveCard";
import { ArchiveDetail } from "./ArchiveDetail";
import { useHolo } from "./Holo";

const NO_FILTER: ArchiveFilter = { query: "", year: "", city: "", newestFirst: true };
const PANEL = ":scope > .archive-panel";

/**
 * The whole archive: intro, search, the events by year, and the opened event on top.
 *
 * An opened event is part of the address (`/archive#slug`), so it can be shared and the back
 * button closes it. The page underneath never goes away: the card grows into the detail view,
 * and moving to the next event flies the page along the dragon behind it. Closing therefore
 * leaves you beside the event you were looking at last.
 */
export function ArchiveView({ events, children }: { events: ArchiveEvent[]; children: ReactNode }) {
  const [filter, setFilter] = useState(NO_FILTER);
  const [active, setActive] = useState<string | null>(null);
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const [stuck, setStuck] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const tools = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  /** Ends a running flight to the next event at once, at its destination. */
  const land = useRef<(() => void) | null>(null);
  /** Whether closing can go back in the history instead of adding to it. */
  const pushed = useRef(false);
  useHolo();

  const shown = useMemo(() => filterEvents(events, filter), [events, filter]);
  const slugs = useMemo(() => shown.map(({ slug }) => slug), [shown]);
  const years = useMemo(() => [...new Set(events.map(eventYear))], [events]);
  const cities = useMemo(
    () => [...new Set(events.map(({ city }) => city).filter(Boolean))].sort(),
    [events],
  );
  const shownYears = [...new Set(shown.map(eventYear))];
  const filtered = Boolean(filter.query || filter.year || filter.city);

  const position = shown.findIndex(({ slug }) => slug === openSlug);
  const open = events.find(({ slug }) => slug === openSlug);
  const onActive = useCallback((slug: string | null) => setActive(slug), []);

  function change(next: Partial<ArchiveFilter>) {
    setFilter((before) => ({ ...before, ...next }));
    // Someone deep in the list would otherwise end up below the results.
    const top = list.current ? list.current.offsetTop - window.innerHeight * 0.25 : 0;
    if (window.scrollY > top) window.scrollTo({ top, behavior: "instant" });
  }

  const card = (slug: string) =>
    list.current?.querySelector<HTMLElement>(`[data-event="${CSS.escape(slug)}"] .archive-card`) ??
    null;

  const focusTitle = () =>
    dialog.current?.querySelector<HTMLElement>("[data-usable] h2")?.focus({ preventScroll: true });

  const centreOf = (element: HTMLElement) => {
    const box = element.getBoundingClientRect();
    return window.scrollY + box.top + box.height / 2 - window.innerHeight / 2;
  };

  /** The card grows into the detail view, and shrinks back to its place. */
  function morph(from: HTMLElement | null, to: () => HTMLElement | null, apply: () => void) {
    if (!document.startViewTransition || prefersReducedMotion()) return apply();
    const name = (element: HTMLElement | null, value: string) => {
      if (element) element.style.viewTransitionName = value;
    };
    name(from, "archive-event");
    const transition = document.startViewTransition(() => {
      name(from, "");
      apply();
      name(to(), "archive-event");
    });
    // The browser skips the animation in a hidden tab. The change itself still happened.
    transition.ready.catch(() => {});
    transition.finished.catch(() => {}).finally(() => name(to(), ""));
  }

  /** From one opened event to another: one card leaves, the page flies on, the next arrives. */
  function travel(slug: string) {
    land.current?.();
    const box = dialog.current;
    const panel = box?.querySelector<HTMLElement>(PANEL);
    const target = card(slug);
    const loaded = loadedGsap();
    if (!box || !panel || !loaded || prefersReducedMotion()) {
      flushSync(() => setOpenSlug(slug));
      if (target) window.scrollTo({ top: centreOf(target), behavior: "instant" });
      focusTitle();
      return;
    }

    const direction = slugs.indexOf(slug) < slugs.indexOf(openSlug ?? "") ? -1 : 1;
    const pages = ".archive-pages";
    const leaving = panel.cloneNode(true) as HTMLElement;
    leaving.inert = true;
    leaving.dataset.leaving = "";
    leaving.querySelectorAll("iframe").forEach((iframe) => iframe.remove());
    box.append(leaving);
    const oldPages = leaving.querySelector(pages);
    if (oldPages) oldPages.scrollLeft = panel.querySelector(pages)?.scrollLeft ?? 0;

    flushSync(() => setOpenSlug(slug));
    const arriving = box.querySelector<HTMLElement>(PANEL);
    const from = window.scrollY;
    const to = target ? centreOf(target) : from;
    const far = window.innerHeight * 1.02 * direction;
    const scroll = { y: from };
    box.dataset.travelling = "";

    const flight = loaded.gsap
      .timeline({ onComplete: () => land.current?.() })
      .to(
        scroll,
        {
          y: to,
          duration: 0.82,
          ease: "power2.inOut",
          onUpdate: () => window.scrollTo({ top: scroll.y, behavior: "instant" }),
        },
        0,
      )
      .to(leaving, { y: -far, scale: 0.94, duration: 0.6, ease: "power2.inOut" }, 0)
      .fromTo(arriving, { y: far }, { y: 0, duration: 0.57, ease: "power2.out" }, 0.25);

    land.current = () => {
      land.current = null;
      flight.kill();
      leaving.remove();
      arriving?.style.removeProperty("transform");
      arriving?.style.removeProperty("translate");
      delete box.dataset.travelling;
      window.scrollTo({ top: to, behavior: "instant" });
      focusTitle();
    };
  }

  /** Brings the page in line with the address: an event's slug, or nothing. */
  function show(slug: string | null) {
    const box = dialog.current;
    if (!box) return;
    if (slug && events.some((event) => event.slug === slug)) {
      if (slug === openSlug) return;
      if (box.open) return travel(slug);
      morph(
        card(slug),
        () => box.querySelector<HTMLElement>(PANEL),
        () => {
          box.showModal();
          flushSync(() => setOpenSlug(slug));
          focusTitle();
        },
      );
    } else if (box.open) {
      land.current?.();
      const back = openSlug ? card(openSlug) : null;
      morph(
        box.querySelector<HTMLElement>(PANEL),
        () => back,
        () => {
          box.close();
          flushSync(() => setOpenSlug(null));
          back?.querySelector("a")?.focus({ preventScroll: true });
        },
      );
    }
  }

  function go(slug: string, replace: boolean) {
    window.history[replace ? "replaceState" : "pushState"](null, "", `#${slug}`);
    if (!replace) pushed.current = true;
    show(slug);
  }

  function close() {
    if (pushed.current) {
      window.history.back();
      return;
    }
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    show(null);
  }

  const followAddress = useEffectEvent(() => {
    const slug = decodeURIComponent(window.location.hash.slice(1));
    if (!slug) pushed.current = false;
    show(slug || null);
  });

  const openFromAddress = useEffectEvent(() => {
    const slug = decodeURIComponent(window.location.hash.slice(1));
    const target = slug ? card(slug) : null;
    if (!target) return;
    window.scrollTo({ top: centreOf(target), behavior: "instant" });
    show(slug);
  });

  useEffect(() => {
    // Closing goes back in the history, and the browser would jump to where the event was opened.
    const before = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    const start = requestAnimationFrame(() => openFromAddress());
    const onAddress = () => followAddress();
    window.addEventListener("popstate", onAddress);
    return () => {
      cancelAnimationFrame(start);
      window.removeEventListener("popstate", onAddress);
      window.history.scrollRestoration = before;
      land.current?.();
    };
  }, []);

  useEffect(() => {
    // The strip above the search bar only needs a background while cards pass below it.
    const bar = tools.current;
    if (!bar) return;
    const observer = new IntersectionObserver(
      ([entry]) => setStuck(!entry.isIntersecting && entry.boundingClientRect.top < 200),
      { rootMargin: `-${parseFloat(getComputedStyle(bar).top) + 1 || 0}px 0px 0px 0px` },
    );
    const line = bar.previousElementSibling;
    if (line) observer.observe(line);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="archive">
      <ArchiveDragon events={slugs} onActive={onActive} />

      {children}

      <div aria-hidden className="archive-line" />
      <div className="archive-tools" role="search" ref={tools} data-stuck={stuck || undefined}>
        <label className="archive-search">
          <Search aria-hidden />
          <span className="sr-only">Search the archive</span>
          <input
            ref={search}
            type="search"
            placeholder="Artist, event or place"
            autoComplete="off"
            value={filter.query}
            onChange={(e) => change({ query: e.target.value })}
          />
        </label>
        <select
          aria-label="Year"
          value={filter.year}
          onChange={(e) => change({ year: e.target.value })}
        >
          <option value="">All years</option>
          {years.map((year) => (
            <option key={year}>{year}</option>
          ))}
        </select>
        <select
          aria-label="City"
          value={filter.city}
          onChange={(e) => change({ city: e.target.value })}
        >
          <option value="">All cities</option>
          {cities.map((city) => (
            <option key={city}>{city}</option>
          ))}
        </select>
        <button
          type="button"
          className="archive-sort"
          onClick={() => change({ newestFirst: !filter.newestFirst })}
        >
          <ArrowUpDown aria-hidden />
          <span>{filter.newestFirst ? "Newest first" : "Oldest first"}</span>
        </button>
      </div>

      <div className="archive-status">
        <span role="status">
          {events.length > 0 && `${shown.length} ${shown.length === 1 ? "event" : "events"}`}
        </span>
        {filtered && (
          <button
            type="button"
            onClick={() => {
              change({ ...NO_FILTER, newestFirst: filter.newestFirst });
              search.current?.focus();
            }}
          >
            Clear search
          </button>
        )}
      </div>

      <div className="archive-list" ref={list}>
        {shownYears.map((year) => (
          <section key={year} aria-labelledby={`year-${year}`}>
            <h2 id={`year-${year}`}>{year}</h2>
            <ol>
              {shown
                .filter((event) => eventYear(event) === year)
                .map((event) => (
                  <ArchiveCard
                    key={event.slug}
                    event={event}
                    active={event.slug === active}
                    eager={slugs.indexOf(event.slug) < 2}
                    onOpen={(slug) => go(slug, false)}
                  />
                ))}
            </ol>
          </section>
        ))}
        {shown.length === 0 && (
          <p className="archive-empty">
            {events.length === 0
              ? "The first events are on their way into the archive."
              : "No event matches this search."}
          </p>
        )}
      </div>

      <dialog
        ref={dialog}
        className="archive-dialog"
        aria-label={open?.title}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        {open && (
          <ArchiveDetail
            key={open.slug}
            event={open}
            previous={position >= 0 ? shown[position - 1] : undefined}
            next={position >= 0 ? shown[position + 1] : undefined}
            onGo={(slug) => go(slug, true)}
            onClose={close}
          />
        )}
      </dialog>
    </div>
  );
}
