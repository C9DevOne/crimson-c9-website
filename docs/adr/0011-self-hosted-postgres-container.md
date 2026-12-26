# ADR-0011: Self-Hosted Postgres Container (Supersedes ADR-0003)

**Status:** Accepted
**Date:** 2026-12-17
**Deciders:** Aaron (covering for Nick, who is away)

## Context

The archive page (CRI-36) is the first feature since the landing-site rebuild that genuinely needs a database. That forces a question `WORKING_LOG.md` has been deferring since Payload went dormant: does the database come back as Supabase, per ADR-0003?

Four risks were parked against the day Payload returned, and all four are Supabase-specific or Supabase-aggravated:

1. **Row-Level Security is disabled on at least one table**, flagged CRITICAL by Supabase's own advisor on 2026-08-26. `rls_disabled_in_public` and `sensitive_columns_exposed` both fired — almost certainly `Users`, meaning password hashes. Supabase auto-publishes every table over PostgREST, which is a second access path that Payload's own `access: {...}` rules do not govern at all. It cannot be fixed blind either: enabling RLS with no policies can break Payload's reads.
2. **One database was shared across production, preview and local development**, with `push: NODE_ENV === "development"` letting any `npm run dev` alter the live schema with no migration and no prompt.
3. **The tracked migration has never been applied.** `payload_migrations` holds a single `name: dev, batch: -1` row — Payload's marker for a dev-push sync — so the live schema is not reproducible from the repo, and running `npm run migrate` against it would try to create tables that already exist.
4. **`payload migrate` has never run in CI** and is untested on Node 26.

Separately, Supabase's free tier pauses a project after seven days without activity. An archive is written to perhaps monthly, so the site would need Pro at $25/month purely to stay awake, plus $10/month for a second project if staging wanted its own database.

Meanwhile the shape of the alternative was already running on the same box three times over: `docmost`, `tickets-prod-db` and `tickets-staging-db` are all `postgres` containers on the `intern` network with nightly `pg_dump` backups and a scripted restore test.

## Decision

**The website gets its own Postgres container in its compose stack, one per stage.** Supabase is no longer part of this project's architecture.

Concretely, mirroring `c9-tickets`: `postgres:18.6`, a `./data/postgres` volume on the server, a `pg_isready` healthcheck, `mem_limit: 384m`, attached only to the `intern` network so it is unreachable from the internet. Backups follow the same pattern — nightly `pg_dump` into `/opt/c9-backups`, pulled off-site to the NAS, with a `restore-test-website.sh` alongside it, because an untested backup is a hypothesis.

## Alternatives Considered

- **Revive Supabase as ADR-0003 specified** — rejected. The RLS exposure is a real, currently-live finding that needs Postgres knowledge to fix safely; separating environments is manual work; the migration-history question still has to be answered; and it costs $25–35/month to keep a monthly-write database from falling asleep. None of that buys anything this workload needs.
- **Stay file-based, as Label Spec v2 chose for releases** — genuinely attractive, and the cheapest, most durable option. Rejected only because the archive is explicitly meant to be editable through a UI by someone who is not opening a pull request. If that requirement ever softens, this is the option to revisit first.
- **Managed Postgres elsewhere (Neon, Hetzner's own, RDS)** — solves nothing Supabase didn't, and adds a vendor.

## Consequences

**What we gain.** The PostgREST exposure stops existing rather than getting patched. Per-stage separation comes free, because each stage is its own container. A new, empty database means the broken migration history does not travel with us — `migrations/20260716_215159_initial_schema` runs clean from zero, so risk 3 above closes without a baseline-or-rebuild decision. Backups, off-site copies and restore testing reuse machinery that is already written and already proven on the ticket shop. No egress, no vendor account, no additional processor to name in the privacy policy. €0.

**What we accept.** We own patching and major-version upgrades. Recovery granularity is last night's dump — there is no point-in-time recovery. Scaling means a Hetzner resize with a few minutes of downtime rather than a dropdown. And Nick's Supabase fluency does not transfer; whoever maintains this is maintaining Postgres directly.

**The constraint to watch.** On 2026-12-17 the server was at **13 GB of 19 GB used (74 %)** with about 2 GB of RAM available, already running eighteen containers including three Postgres instances. Two more fit, but the headroom is thinning. This is a standing item, not a one-off check — and it is a large part of why ADR-0012 keeps media off the local disk.

Risk 4 — `payload migrate` untested on Node 26 — is unaffected by this decision and still has to be settled. It moves to CRI-38, where the ticket shop's migrate-on-start pattern is the thing to copy.
