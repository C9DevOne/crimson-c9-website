# CONCEPT: Archive

_Status: Current — 2026-12-28_

`/archive` — a living digital record of CrimsonC9's event history, from the first event to the most recent one. Site-wide navigation rules live in `CONCEPT_site-structure.md`; this covers what's specific to this page.

Tracked as CRI-36.

---

## 1. What this page is

Not a gallery and not a news feed. It is the collective's **record of itself**: every event that happened, when, where, who played, and what came out of it — photographs, aftermovies, Instagram posts, recorded sets.

Two consequences follow from calling it a record rather than a showcase, and both constrain everything below:

- **It must still work with the animation off.** A record that is unreadable without JavaScript, or on a slow phone, or with `prefers-reduced-motion` set, has failed at the only thing it exists to do. The dragon is how the record is presented, not what it is.
- **It accumulates forever and is edited by hand.** Every design decision should assume forty entries, not four, and should assume the person adding the fortieth is tired and working from their phone.

## 2. Route

`/archive`, as its own page.

This is a change to the documented structure. `CONCEPT_site-structure.md` §49 placed the archive inside `/events`, with entries at `/events/[slug]`. Confirmed 2026-12-17 (Aaron): the archive is substantial enough to be its own destination, and `/events` keeps the forward-looking job — the entry screen, what's coming, where to buy a ticket.

Open: whether individual entries live at `/archive/[slug]`, and whether `/events/[slug]` redirects there. Not urgent — nothing is published at either path yet.

## 3. The dragon

**A Chinese dragon seen from above, running down the page, forming the timeline's line.** Event entries anchor to points along its body. Scrolling moves through the collective's history; the dragon moves with you.

Mechanically this is `CONCEPT_page-homepage.md` §2's spec turned vertical and driven by scroll instead of a clock: one SVG path, body segments sampling that path at fixed offsets behind the head, each rotated to the path's tangent so the body bends naturally wherever the path curves. That homepage dragon was never built; this is where the technique gets its first real use.

**Built with GSAP** — core, ScrollTrigger and MotionPathPlugin, dynamically imported so none of it touches the landing page. Full reasoning in `ADR-0013`; the short version is that scroll _velocity_ is what separates a creature from a sprite on a wire, and CSS scroll-driven animations expose scroll position only.

What the velocity buys, concretely: the body stretches when you scroll fast, gathers and undulates when you stop, and overshoots a little when you reverse. That is the difference between a dragon and a progress bar.

**Hard requirements, not polish:**

- `prefers-reduced-motion` → static path, static dragon, every event reachable.
- Keyboard and screen-reader users get a plain ordered list. The dragon is `aria-hidden` presentation.
- A static fallback frame if GSAP fails to load or initialise — never a blank space. Same rule as `CONCEPT_page-homepage.md` §5.
- **A reduced segment count on small screens.** Dozens of segments transforming per frame on a mid-range Android is the most likely way this page ends up bad, and it needs testing on real hardware early rather than at the end.

**As built** (2026-12-28, agreed with Aaron over several prototypes). This settles the design questions further down in this section, which are kept for their reasoning:

- Events on the left, dragon on the right. The newest event is the head at the top, the first event the tail. Sorting reorders the events only; the dragon never turns.
- The body is dark interlocking blades with a red-orange blade inside, one segment per event. The segment beside the current event glows.
- The motion is one sine wave that runs from head to tail at a constant speed; only its height varies a little. Fast scrolling spreads the blades. No swaying, no particles.
- An event opens in place as a 16:9 card (the whole screen on phones) with two pages, Overview and Media, that can be swiped endlessly in both directions. Moving to the next event flies the page along the dragon. The open event is in the address as `/archive#slug`.
- `src/components/animations/archive-dragon/dragon.ts` only draws and does not know GSAP. The first frame is therefore also the fallback: without GSAP or with reduced motion the dragon is still, and everything else works.
- MotionPathPlugin (named in ADR-0013) is not used. The spine is recalculated on every frame, so there is no fixed path for it to follow. GSAP core and ScrollTrigger are loaded dynamically as decided.
- On phones the outline has fewer points, and only segments on screen are redrawn at any size.

**The existing spike is the wrong creature.** `.spike/index.html` — "P0 spike — homepage layers + dragon", 2026-08-29 — is a working GSAP + MotionPathPlugin rig, but it builds the body out of `<circle>` elements with a tapering radius and a head made of three more circles. That is a bead chain orbiting an ellipse: the Snake-game read `CONCEPT_page-homepage.md` §2 asked for, and a concept Aaron was not happy with (confirmed 2026-12-18). **Do not start from its visual treatment.** Its path sampling and segment-offset maths are still worth reading; its rendering is not.

**The body is drawn in line, not in beads** (Aaron, 2026-12-18). This is the defining visual constraint of the page, and it is also what makes the dragon consistent with the rest of the site — the hero is hairlines, the starfield's constellations are travelling dashed strokes, and `VISION.md` §3 asks for organic and geometric at once. A tapering ribbon of line-work belongs here in a way a string of circles does not.

Three line treatments to resolve by looking, not by argument — they compose rather than compete:

- **A contoured spine.** The body is one path per frame, generated by sampling the spine, taking the normal at each sample and offsetting by half the body width at that point — so the silhouette tapers head to tail with crisp line edges. Note this cannot be a `stroke-width` on the spine, which is uniform by definition; the outline has to be built.
- **Parallel contour lines.** The spine plus two to four strokes running alongside it, reading as technical line-art rather than an illustration.
- **Ribs.** Short perpendicular strokes at intervals along the spine — the vertebral read, and the thing that most says "Chinese dragon seen from above" without drawing scales.

Whiskers, mane and tail streamers are the strongest Chinese-dragon signal available and are pure line work: thin polylines trailing behind the head with their own lag. This is where GSAP's velocity-driven secondary motion earns its place (`ADR-0013`).

Open for design: segment count and silhouette, whether there are whiskers or a mane with trailing motion, how an event node reads against the body, and what happens at the head (the first event) and the tail (now).

## 4. Content model

The existing `Events` collection already carries most of this — title, slug, status, date, venue, city, description, `coverImage`, `gallery[]` with captions, and `lineup[]` with its resident-artist-versus-guest-name condition. It was written for exactly this job in August and has been waiting since.

What changes:

**One typed `links[]` array** replaces `aftermovieUrl`, `residentAdvisorUrl`, `recordings[]` and `promoMaterials[]`. Those are four fields that each exist because a platform did; the next platform would have been a fifth.

**Platform is detected from the URL, never chosen from a dropdown** (Aaron, 2026-12-17). An editor pastes a link and the right brand logo appears beside it.

- `src/lib/platforms.ts` maps hostname → platform id, display name, and a `react-icons` brand component. `ri` is already a dependency and covers Instagram, YouTube, SoundCloud, Spotify, Bandcamp, TikTok, Facebook and X.
- **Match on the parsed hostname, never on a substring of the whole URL.** `example.com/?ref=youtube.com` must not read as YouTube.
- Handle the real variants: `youtu.be` alongside `youtube.com`, `instagr.am` alongside `instagram.com`, `on.soundcloud.com`.
- **Unknown hosts degrade, never fail** — a generic external-link icon and the bare hostname as the label. An archive accumulates links to venues, blogs and platforms that have since died; none of those should produce an error or a blank.
- A `beforeChange` hook stamps the detected platform onto the row, with a manual override for the cases detection gets wrong. Detection is a default, not a cage.
- Unit-tested against a fixture list of real URLs. Pure string logic with sharp edges — not something to verify by eye.

## 5. Embeds and the privacy promise

The privacy section says we use no third-party trackers or cookies. Two things follow, and they are requirements rather than preferences:

- **YouTube is click-to-load against `youtube-nocookie.com`.** A standard embed loads Google scripts on page load, which would make that sentence false. A static thumbnail that swaps for the iframe on click keeps it true, and is faster anyway.
- **Instagram gets no embed at all.** oEmbed has required a Facebook app and token with app review since October 2020, and it is rate-limited. Store the permalink, host the thumbnail ourselves on R2, link out. Lower maintenance and it will not silently break.

## 6. Infrastructure

- **Database:** the website's own Postgres container, one per stage, on the `intern` network. `ADR-0011`, supersedes the Supabase decision. This is the feature that brings Payload back out of dormancy — see CRI-38.
- **Media:** Cloudflare R2, bucket `c9-archive-media`, served through `media.crimsonc9.com`. `ADR-0012`, supersedes the Backblaze B2 decision.
- **Admin access:** Payload's admin behind Authelia, with Payload's own `Users` login on top. The `crimsonc9.com` Caddy block currently imports no login at all, unlike `staging.crimsonc9.com`, so it needs its own path block.

## 7. Open questions

- ~~Do individual entries get their own page?~~ No, they expand in place (2026-12-28).
- Is there a manual ordering override for same-day events, or does `date` alone carry it?
- ~~What does the head anchor to?~~ The newest event (2026-12-28).
- How far back does the record actually go, and who has the photographs? This is a content question, not a build one, and it is the one most likely to be the real bottleneck.
