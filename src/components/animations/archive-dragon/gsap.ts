/**
 * GSAP is for `/archive` only and is loaded after the page, never bundled with it (ADR-0013).
 * Everything that uses it has to work without it: `loadedGsap()` is null until it arrived, and
 * stays null if it never does. The page is then simply still.
 *
 * MotionPathPlugin from the ADR is not here: the spine is recalculated on every frame, so there
 * is no fixed path for the plugin to follow.
 */
type Loaded = {
  gsap: (typeof import("gsap"))["gsap"];
  ScrollTrigger: (typeof import("gsap/ScrollTrigger"))["ScrollTrigger"];
};

let loaded: Loaded | null = null;

export const loadedGsap = () => loaded;

export async function loadGsap(): Promise<Loaded> {
  if (loaded) return loaded;
  const [{ gsap }, { ScrollTrigger }] = await Promise.all([
    import("gsap"),
    import("gsap/ScrollTrigger"),
  ]);
  gsap.registerPlugin(ScrollTrigger);
  loaded = { gsap, ScrollTrigger };
  return loaded;
}

export const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
