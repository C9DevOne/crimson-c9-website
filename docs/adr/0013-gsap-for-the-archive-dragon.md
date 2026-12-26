# ADR-0013: GSAP for the Archive Dragon (Supersedes ADR-0008)

**Status:** Accepted
**Date:** 2026-12-17
**Deciders:** Aaron

## Context

ADR-0008 asked how to split animation work between Framer Motion and GSAP, and was answered on 2026-11-23 by the redesign needing neither: every piece of motion on the live site is CSS, `gsap`, `lenis`, `three` and `@react-three/fiber` were removed from `package.json` that day, and `framer-motion` survives in `DecryptedText` alone.

That update left a door open, in its own words: _"This is not a ban. If a timeline genuinely needs scrubbing or sequencing beyond what CSS can express, reopen it — but add the dependency for that specific job, not as a default."_

The archive dragon (CRI-40) is the first thing to walk through it. It is a Chinese dragon seen from above, forming the timeline's line down `/archive`, with event entries anchored along its length.

CSS scroll-driven animations are no longer the limiting factor they were when ADR-0008 was written. `animation-timeline: scroll()` became Baseline on 2026-10-27, with Firefox 159 shipping it enabled by default, Safari since 26 and Chrome since 115. Combined with `offset-path` and `offset-rotate: auto`, CSS alone can put many segments on one path, offset each along it, and rotate each to the path's tangent — the whole static skeleton of this effect, compositor-driven and off the main thread.

So the question is not "can CSS do a dragon on a path." It can. The question is what separates a dragon on a path from a dragon that reads as alive.

## Decision

**GSAP for this page**, core plus ScrollTrigger plus MotionPathPlugin, imported dynamically so that none of it reaches the landing page's bundle.

The deciding capability is **scroll velocity**. A creature should stretch when you scroll fast, gather and undulate when you stop, and overshoot slightly when you reverse. All of that is a function of how fast the scroll is changing, and CSS scroll-driven animations expose scroll _position_ only — there is no velocity, no spring, no secondary motion that lags behind the primary one. Reaching for it from CSS means reintroducing a JavaScript rAF loop to measure velocity and publish it as a custom property, at which point the honest description is a hand-rolled animation library with fewer tested edge cases than the one we declined to install.

GSAP has also been free for commercial use since 30 April 2025, MotionPathPlugin and ScrollTrigger included, so the Club-plugin licensing consideration that shaped earlier discussions no longer exists.

## Alternatives Considered

- **Pure CSS (`offset-path` + `animation-timeline: scroll()`)** — the right answer for a progress indicator or a decorative line, and it was prototyped first on purpose. Rejected for this because position-only animation makes the dragon a well-drawn sprite being dragged along a wire rather than a creature responding to the reader.
- **Framer Motion, already installed** — `useScroll` plus springs would get the velocity-driven feel, but it has no motion-path primitive, so following an SVG path with dozens of tangent-rotated segments would be hand-written on top of it. The wrong half of the problem solved.
- **Hand-rolled rAF loop, no dependency** — considered seriously, since it is the option that honours "no new dependency" literally. Rejected because it is the same code with worse scroll normalisation across browsers and no test suite behind it.

## Consequences

**What we gain.** Scroll-velocity-driven secondary motion, which is the whole reason the page is worth building as a dragon instead of a list. ScrollTrigger also handles the anchoring of event nodes to path positions, which would otherwise be bespoke intersection logic.

**What we accept.** Roughly 35 KB gzipped of JavaScript — GSAP core plus the two plugins — on one route. A second animation idiom in the codebase alongside CSS and the one surviving Framer Motion component, which is a real cost to contributors and the thing ADR-0008 was most worried about.

**Scope is the mitigation, and it is binding.** GSAP is for `/archive` and nothing else. It is dynamically imported, it does not enter the shared bundle, and a second page wanting it is a new conversation rather than a precedent already set. The default everywhere else remains CSS.

**What must not regress.** Under `prefers-reduced-motion` the path and the dragon are static and every event stays reachable. Keyboard and screen-reader users get a plain ordered list; the dragon is presentation only. If GSAP fails to load or initialise, the page falls back to a static frame rather than a blank space — the same rule `CONCEPT_page-homepage.md` §5 set for the homepage dragon.

**The real risk is mobile, not bundle size.** Dozens of segments transforming every frame on a mid-range Android is the most likely way this page ends up bad, and no library choice fixes that. A reduced segment count on small screens and testing on real hardware early are requirements, not polish.
