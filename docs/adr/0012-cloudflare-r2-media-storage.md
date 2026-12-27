# ADR-0012: Cloudflare R2 for Media Storage (Supersedes ADR-0004)

**Status:** Superseded by ADR-0014
**Date:** 2026-12-17
**Deciders:** Aaron

## Context

ADR-0004 chose Backblaze B2 in May 2026, and `concepts/CONCEPT_media-pipeline.md` was written against it in detail. Neither was ever implemented: `@payloadcms/storage-s3` is not in `package.json`, no bucket exists, and with Payload dormant there has been no upload path at all.

In the meantime the decision was effectively overtaken. **Label Spec v2** (Lorin, 2026-12-06) explicitly reverses "the Payload/B2 media pipeline" and puts the label's audio and cover art on **Cloudflare R2** — bucket `c9-label-media` served through `media.crimsonc9.com`, a second private bucket for masters, an R2-Admin-scoped role for Lorin, and setup tracked in CRI-26. That contradiction between an Accepted ADR and a current spec has been sitting in the docs unrecorded since.

The archive page (CRI-36) now needs somewhere to put event photography, which forces the question rather than letting it drift further.

## Decision

**Media goes to Cloudflare R2**, in the same account the label already uses, in its own bucket `c9-archive-media` served through `media.crimsonc9.com`.

Its own bucket rather than a prefix under `c9-label-media`, so its access token can be scoped independently of the label's — the archive's token goes on the website server (Payload uploads server-side), where the label's deliberately does not.

## Alternatives Considered

- **Backblaze B2, as ADR-0004 specified** — cheaper per gigabyte (~$6/TB-month against R2's $0.015/GB-month), but egress is free only up to three times the stored volume per month, and it would mean the collective's media lives with two providers for no benefit. R2 is already set up, already has a media domain on a domain we control, and already has a scoped access role in use.
- **Local disk on the Hetzner box** — ruled out on the numbers. The server was at 13 GB of 19 GB used on 2026-12-17; an event archive with galleries is tens of gigabytes over a decade.
- **Hetzner volume or Storage Box** — cheap (~€4.40/100 GB, ~€3.80/TB respectively), but galleries would then stream off a 2-vCPU box through Caddy with no CDN in front. Wrong tool for image-heavy pages.

## Consequences

**What we gain.** Zero egress fees, which is what actually matters for photo galleries. One storage provider across the label and the archive, one media domain, one Cloudflare account, no new vendor and no new processor for the privacy policy. At ~100 GB the bill is around $1.50/month.

**What we accept.** `media.crimsonc9.com` is proxied (orange cloud) — the one documented exception to this project's proxy-off rule, because R2 custom domains are always served by Cloudflare itself rather than by Caddy. We also accept a dependency on Cloudflare for both DNS and media, which is concentration we have already chosen elsewhere.

**Pricing note.** R2 Standard rises from $0.015 to $0.0185 per GB-month on 1 January 2027 for new pay-as-you-go subscriptions; existing accounts keep the current rate until 15 March 2027. Egress stays free. At this volume it is a difference of cents, and the existing account predates the change.

**What this does not settle.** `concepts/CONCEPT_media-pipeline.md` is written throughout against B2 — its prefix layout, its lifecycle-rule warnings and its Object Lock discussion. It needs a pass to match this decision. The C9 Media Portal concept depends on it and inherits the same correction. Neither is urgent; both are now known-stale.
