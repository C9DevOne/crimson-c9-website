"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";

import { loadedGsap, prefersReducedMotion } from "@/components/animations/archive-dragon/gsap";

/** Overview and media, three times in a row. */
export const ROUNDS = 3;
const PAGES = 2;
/** The copies everything rests on: the middle round. */
const HOME = PAGES;

const wrap = (value: number) => ((value % PAGES) + PAGES) % PAGES;

/**
 * Two pages that can be swiped in either direction forever. After every swipe the scroller
 * jumps to the same page in the middle round, which looks identical, so there is always
 * another page on both sides. Touch and trackpad use native scrolling; the mouse can drag.
 *
 * `rest` is the only copy people can use. The others are `inert` and hidden from screen readers.
 */
export function useEndlessPages(enabled: boolean) {
  const scroller = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const [rest, setRest] = useState(enabled ? HOME : 0);
  const [current, setCurrent] = useState(0);
  const glide = useRef<{ kill: () => void } | null>(null);
  const idle = useRef(0);
  /** Same as `rest`, readable while the size is changing. */
  const resting = useRef(HOME);

  /**
   * The red bar is tied to the swipe itself. Leaving Overview to the left, it goes out on the
   * left and comes back in from the right on Media, and the other way round.
   */
  const placeBar = useCallback(() => {
    const view = scroller.current;
    const bar = tabs.current;
    if (!view || !bar || view.clientWidth === 0) return;
    const [overview, media] = bar.querySelectorAll("button");
    const [first, second] = bar.querySelectorAll<HTMLElement>("[data-bar]");
    if (!overview || !media || !first || !second) return;
    const x = wrap(view.scrollLeft / view.clientWidth);
    const put = (element: HTMLElement, left: number, width: number) => {
      element.style.width = `${width}px`;
      element.style.transform = `translateX(${left}px)`;
    };
    if (x <= 1) {
      const width = overview.offsetWidth + (media.offsetWidth - overview.offsetWidth) * x;
      put(first, media.offsetLeft * x, width);
      put(second, 0, 0);
    } else {
      const out = (bar.clientWidth - media.offsetLeft) * (x - 1);
      put(first, media.offsetLeft + out, media.offsetWidth);
      put(second, -overview.offsetWidth * (2 - x), overview.offsetWidth);
    }
    setCurrent(Math.round(x) % PAGES);
  }, []);

  const settle = useCallback(() => {
    const view = scroller.current;
    if (!view || view.clientWidth === 0 || glide.current || view.dataset.free) return;
    const page = HOME + wrap(Math.round(view.scrollLeft / view.clientWidth));
    if (Math.abs(view.scrollLeft - page * view.clientWidth) > 1) {
      view.scrollLeft = page * view.clientWidth;
    }
    resting.current = page;
    setRest(page);
    placeBar();
  }, [placeBar]);

  const stopGlide = useCallback(() => {
    glide.current?.kill();
    glide.current = null;
    if (scroller.current) delete scroller.current.dataset.free;
  }, []);

  const glideTo = useCallback(
    (page: number) => {
      const view = scroller.current;
      if (!view) return;
      stopGlide();
      const end = () => {
        view.scrollLeft = page * view.clientWidth;
        stopGlide();
        settle();
      };
      const loaded = loadedGsap();
      if (!loaded || prefersReducedMotion()) return end();
      view.dataset.free = "true"; // scroll snapping would fight the animation
      glide.current = loaded.gsap.to(view, {
        scrollLeft: page * view.clientWidth,
        duration: 0.42,
        ease: "power2.out",
        onComplete: end,
      });
    },
    [settle, stopGlide],
  );

  /** One page to the left (-1) or to the right (1). */
  const turn = useCallback(
    (direction: number) => {
      const view = scroller.current;
      if (!enabled || !view) return;
      if (glide.current) {
        stopGlide();
        settle();
      }
      glideTo(Math.round(view.scrollLeft / view.clientWidth) + direction);
    },
    [enabled, glideTo, settle, stopGlide],
  );

  useLayoutEffect(() => {
    const view = scroller.current;
    if (!enabled || !view) return;
    view.scrollLeft = HOME * view.clientWidth;
    placeBar();
    let width = view.clientWidth;
    const observer = new ResizeObserver(() => {
      if (view.clientWidth === width) return;
      width = view.clientWidth;
      // Back to the page that was open. The scroll position is no help here: by now the
      // browser may or may not have moved it to fit the new width.
      stopGlide();
      view.scrollLeft = resting.current * width;
      settle();
    });
    observer.observe(view);
    return () => observer.disconnect();
  }, [enabled, placeBar, settle, stopGlide]);

  useEffect(
    () => () => {
      window.clearTimeout(idle.current);
      glide.current?.kill();
    },
    [],
  );

  const onScroll = () => {
    placeBar();
    window.clearTimeout(idle.current);
    idle.current = window.setTimeout(settle, 110);
  };

  const onPointerDown = (down: ReactPointerEvent<HTMLDivElement>) => {
    const view = scroller.current;
    if (!enabled || !view || down.pointerType !== "mouse" || down.button !== 0) return;
    if (down.target instanceof Element && down.target.closest("a, button, iframe")) return;
    if (glide.current) {
      stopGlide();
      settle();
    }
    const startX = down.clientX;
    const startTime = down.timeStamp;
    const startLeft = view.scrollLeft;
    const page = Math.round(startLeft / view.clientWidth);
    let moved = 0;

    const move = (event: PointerEvent) => {
      moved = event.clientX - startX;
      if (Math.abs(moved) > 6) view.dataset.free = "drag";
      if (view.dataset.free) view.scrollLeft = startLeft - moved;
    };
    const up = (event: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      if (!view.dataset.free) return;
      const speed = Math.abs(moved) / Math.max(1, event.timeStamp - startTime);
      const far = Math.abs(moved) > view.clientWidth * 0.18;
      const flick = speed > 0.45 && Math.abs(moved) > 24;
      glideTo(page + (far || flick ? -Math.sign(moved) : 0));
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  return { scroller, tabs, rest, current, turn, handlers: { onScroll, onPointerDown } };
}
