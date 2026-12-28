# Working Log

_Status: Current — 2026-11-23_

The project's week-to-week state: what's unresolved, what's risky, and what's known work not yet done. Unlike the other docs, this one isn't meant to go through a review pass each time — edit it freely as things change or get resolved. Just delete an item once it's actually closed; its resolution belongs wherever it was properly decided (an ADR, a `CONCEPT_*.md`, etc.), not preserved here.

**What doesn't belong here:** a decision that's been made (→ ADR), a mistake already survived (→ `TRAP_LORE.md`), or a question specific to one page (→ that page's own `CONCEPT_*.md` §Open Questions). This log is for things that are either genuinely cross-cutting, or don't have another home yet.

---

## Current State

**The site is live on its own infrastructure.** `crimsonc9.com` serves a single-page landing site from a Docker container on the Hetzner box, behind Caddy. Vercel is disconnected.

The page is hero → upcoming events → channels → contact. The hero sets "Change Through Music" in Cinzel Decorative over the event photograph, with a chromatic-displacement treatment that tracks the pointer; the background is a seeded starfield with occasional constellations and meteors. The navbar is gone — navigation is the Lantern, now a sphere of light between two beams, which turns a full revolution on open.

`/imprint` and `/terms` are live and legally required. The Impressum carries real publisher details (see below). Everything else — `/about`, `/artists`, `/connect`, `/contact`, `/events`, `/music`, `/support` — stays disabled under Next's `_`-prefix convention, and `proxy.ts` redirects anything unlisted to `/` in production.

**Payload is back in routing** (CRI-38): admin at `/payload/admin`, REST API at `/payload/api`, both behind the team login in Caddy (c9-infra). The app now needs its Postgres container to start. Uploads go to R2 (`c9-media`) under a folder per stage, `archive/` in production and `staging/archive/` on staging, because both share the bucket (ADR-0014). Without the `S3_*` variables the CMS refuses uploads.

**`/archive` is built** (CRI-40): past events from the CMS on the left, the dragon on the right, each event opening in place under `/archive#slug`. It shows events 24 hours after their date and hides drafts and cancelled ones. How it works and what was decided: `concepts/CONCEPT_page-archive.md` §3. Still open: a test on a real mid-range phone, and the content itself.

**Staging exists.** `staging.crimsonc9.com` is behind the team login and deploys **any branch** on a manual workflow dispatch — it is the preview mechanism now that Vercel's per-PR URLs are gone.

**Deploys:** merge to `main` → CI → image to GHCR → `deploy.sh` over a restricted SSH key → healthcheck-gated swap with automatic rollback.

## Open Risks

Things that could cause real problems if left unresolved, roughly in order of how much they block.

> **The Supabase-era database risks are closed, not deferred.** On 2026-12-17 the database decision moved to the website's own Postgres container ([ADR-0011](./adr/0011-self-hosted-postgres-container.md)). The RLS exposure, the single shared database and the broken migration history were all Supabase-specific and leave with it — a new, empty database per stage has none of them. What follows is what is actually still open.

- ~~**`payload migrate` has never run in CI and is untested on Node 26.**~~ **Closed 2026-12-27.** It was not merely untested — it was _broken_, with exactly the predicted `ERR_REQUIRE_ASYNC_MODULE`, and had been for as long as Node 20's pin had been expired. Nothing noticed because the CMS was out of routing, so no check ever executed it.

  Fixed twice over. `payload migrate --disable-transpile` makes the CLI work locally, by dropping tsx from the path so Node 26 strips the types itself; that needs explicit `.ts` extensions across the config graph (see [TRAP_LORE](./TRAP_LORE.md)). The container does not use the CLI at all — the Postgres adapter's `prodMigrations` applies the migrations while Payload initialises, and `src/instrumentation.ts` forces that initialisation before the server accepts requests. CI starts the real image against a real Postgres, waits for healthy, and asserts the row lands in `payload_migrations`, so this cannot regress unseen again.

  One correction worth keeping: "the tickets image … is the pattern to copy" was wrong. c9-tickets copies a hand-written `db/migrate.mjs` and plain SQL into its slim final stage; Payload's migrations are TypeScript needing the Payload runtime, which a slim stage has no `node_modules` for. Trying to reconstruct that tree file by file cost five CI rounds and got nowhere — the record is in TRAP*LORE. `prodMigrations` sidesteps it entirely by having the config \_import* the migrations, so the build carries them in.

- ~~**`push: NODE_ENV === "development"` is still in `payload.config.ts`.**~~ **Closed 2026-12-27.** It now requires both an explicit `PAYLOAD_DEV_PUSH=true` and a `DATABASE_URI` whose host is loopback, so setting it and forgetting it cannot reach a stage — a stage's host is `db`. Dev push stays available for collection work; it just can no longer be switched on by `NODE_ENV` alone.

- ~~**Media storage is unimplemented.**~~ **Closed 2026-12-27** in code: `src/lib/media-storage.ts`, tested in CI against a stand-in bucket. Still to confirm on staging with the real R2 token.

- **Disk headroom on the Hetzner box.** On 2026-12-17 it was at **13 GB of 19 GB used (74 %)** with ~2 GB RAM available, running eighteen containers and three Postgres instances. The archive adds two more. It fits, but this is now a thing somebody should watch rather than assume, and it is why media goes to object storage rather than local disk.

- **Postgres backups for the website do not exist yet.** The ticket shop's `backup-tickets.sh` and `restore-test-tickets.sh` are the pattern; the website's equivalents have to be written and one restore actually run. An untested backup is a hypothesis. CRI-37.

- **Legal texts have not been checked by a lawyer.** The Impressum and the privacy policy are the TIC-25 drafts — accurate, but unreviewed, and now public. TIC-31 covers the external check. The privacy policy still carries a visible note that data-processing agreements with Hetzner, Cloudflare and Zoho are unconfirmed.

---

## Pending Decisions

Real choices that need to be made, with no deadline forcing them yet.

- **Connect affordance placement** — global vs. homepage-only, currently leaning global pending how it looks in context. See `concepts/CONCEPT_site-structure.md` §3.3.
- **YouTube Content ID exposure** for DJ set uploads — unresolved.
- **Finished export file retention** after a set is published to YouTube — unresolved.
- **Artists secondary navigation** — the wheel redesign into a dormant/hologram experience (`concepts/CONCEPT_page-artists.md`) dropped the "see several artists at once" view the old wheel gave for free. A persistent name-index side panel is proposed to compensate but not yet confirmed — needed before that page's navigation section is complete.

---

## Pending Actions

Known work, not yet done. Not decisions — just things somebody needs to actually build or write.

- **Restore the interior routes as prototype pages ship.** Each is `_`-prefixed under `src/app/(frontend)/`; drop the prefix and uncomment the matching entry in `Footer.tsx` / `AppSidebar.tsx`. `/imprint` and `/terms` are legally required in DE and must be back before public launch.
- **Create `/docs/personal/` preference files** per contributor — `aaron.md` exists; others don't.
- **robots.txt and sitemap.xml** — neither exists and the site is public (CRI-8).
- **Supersede or retire the pre-prototype page concepts.** `CONCEPT_page-homepage.md` describes a compass-navigation homepage that the live landing page is not, and `CONCEPT_page-universal-menu.md` §1 describes a paper lantern that is now a sphere of light. Both are being revisited deliberately rather than patched — see the note at the end of the menu concept.
- **Backfill names on the three pre-dating entries in `TRAP_LORE.md`**, if whoever hit them wants to claim them. Minor, no rush.
- **Create the R2 token for the website server** (Object Read & Write, `c9-media` only) and fill in the `S3_*` values in both stage `.env` files.
- **Write the website's Postgres backup + restore-test scripts and run one actual restore.** Copy `backup-tickets.sh` and `restore-test-tickets.sh` in `c9-infra`. Schedule a restore test twice a year (DB + a sample object from R2).
- **2FA on the org email**, with recovery codes stored somewhere a second person can reach them. 2FA living only on one phone is still a single point of failure.
- **Decide what happens to the pre-prototype routes** — `/contact` overlaps the form scoped into `/connect`; `/support` has no clear purpose against current scope; `/imprint` and `/terms` are legally required and need a home in the navigation model; `/dev/*` should not be reachable in production. Listed in `concepts/CONCEPT_site-structure.md` §2.
- **Bring the archive page in** (CRI-36) — `/archive`, the event record on the dragon timeline. This is the feature that brings Payload, the database and media uploads back; concept in `concepts/CONCEPT_page-archive.md`, decisions in ADR-0011 / 0012 / 0013. Sub-issues CRI-37 (infra), CRI-38 (Payload + admin access), CRI-39 (content model), CRI-40 (the dragon).
- **Correct `concepts/CONCEPT_media-pipeline.md` for R2.** It is written throughout against B2 — prefix layout, lifecycle-rule warnings, Object Lock. ADR-0012 makes all of that stale. `concepts/CONCEPT_C9-media-portal.md` depends on it and inherits the same correction.
- **Scope the C9 Media Portal build** — spec is complete and ready to build against (`concepts/CONCEPT_C9-media-portal.md`): one `Assets` collection with a `stage` field, 5 GB upload threshold, guest-only consent, email notification, no reviewer assignment. Depends on B2 being wired first.

---

## Deferred (not pending — deliberately parked)

Reminder-only, full detail in `concepts/CONCEPT_site-structure.md` §6: individual artist pages, artist self-serve accounts, Shop, Broadcast/News (scrapped), Library search & accounts, mobile layout (immediately after prototype, not distant).
