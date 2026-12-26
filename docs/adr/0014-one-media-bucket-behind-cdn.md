# ADR-0014: One Media Bucket Behind cdn.crimsonc9.com (Supersedes ADR-0012)

**Status:** Accepted
**Date:** 2026-12-26
**Deciders:** Aaron

## Context

ADR-0012 is nine days old and contained a contradiction that nobody caught while writing it. It specified the archive's media in **its own bucket `c9-archive-media`**, and in the same sentence **served through `media.crimsonc9.com`**. Those two cannot both be true: an R2 custom domain is attached per bucket, one hostname to one bucket, and `media.crimsonc9.com` was already attached to `c9-label-media` from CRI-26. The contradiction only surfaced when the setup steps were being written out for someone to actually execute.

The naming was the second problem, and the one with a longer tail. `c9-archive-media` is a bucket named after a single page. Artist media, post images and the media portal would each have taken the same shape, and every one of them is another custom domain, another CORS policy, another token and another entry in whatever documents the arrangement. Aaron pushed back on exactly this: _"if we have more buckets later, for example for artist media, do we make a new one every time?"_

Two things made the correction nearly free at this moment, and both were verified rather than assumed:

- **`c9-label-media` was empty** — zero objects. Lorin's ingest script had never run, Part B of CRI-26 was entirely unticked, and nothing had been published from that hostname. There was no migration to perform and no URL anywhere to break.
- **Nothing referenced the hostname in code.** A search across all thirty repositories under `~/Code` found `media.crimsonc9.com` and `c9-label-media` in six files, every one of them documentation.

A month later, with the ingest script run and release URLs in circulation, this would have been a migration with a coordination cost. Today it was a rename.

## Decision

**One public bucket, `c9-media`, behind one origin, `cdn.crimsonc9.com`**, with content separated by prefix: `releases/` for the label, `archive/` for the event archive, and whatever follows under its own prefix.

**`c9-label-masters` stays a separate, private bucket.** Public versus private is a bucket-level setting in R2, not a path-level one, so that split is forced by the platform rather than chosen. It holds the WAV masters and cover originals and has no custom domain and no `r2.dev` URL.

A new bucket is justified by **a different public/private posture, or a different holder of the write credential** — not by a new feature. Artist media does not get a bucket; it gets `artists/`.

`cdn.` rather than `media.` because the hostname is a CDN origin for every kind of site media, not the label's media endpoint. The old name described one of its tenants.

## Alternatives Considered

- **Two hostnames, two buckets** (`media.` for the label, `cdn.` for the site) — the first proposal, and wrong. Both hostnames do precisely the same thing: serve public R2 objects over HTTP. Two names for one function means every consumer has to know which origin applies to which asset type, forever, for no benefit.
- **A Worker on one hostname routing by path to two buckets** — genuinely solves one-origin-two-buckets, and would preserve separate tokens. Rejected as a moving part in the request path of every image, with its own caching behaviour to reason about, bought to protect files that are regenerable.
- **Archive media under `c9-label-media`** — no new bucket at all, but it leaves a bucket whose name actively misleads the next person to read it, and it was the same single-token exposure as the chosen option without the honest name.
- **Keeping `media.crimsonc9.com` as the single origin** — equivalent in function, and a smaller diff. Rejected because the rename cost nothing today and the name is wrong for what the bucket now holds.

## Consequences

**What we gain.** One origin for all public media, so nothing in the codebase ever has to choose between two. One CORS policy. One bucket to reason about for lifecycle and cache rules. A bucket name that will still be accurate when the archive, the artist pages and the portal are all using it.

**What we accept.** The write token on the website server can also overwrite or delete the label's objects under `releases/`. This is the real cost of a single bucket, and it is acceptable because of what lives there: `releases/` holds **derived** files — streaming MP3s, waveform peaks, cover variants — which the ingest script regenerates from the masters. The masters themselves are in a separate private bucket the server has no access to. The worst case is a re-run of the ingest script, not data loss.

**The hotlink rule covers `/releases/` only.** Its expression was retargeted to the new host but its path condition was deliberately left alone, so event photography under `archive/` is freely hotlinkable. That is the intended behaviour — hotlink protection matters for streaming audio in a way it does not for gallery images — but it is a choice, not an oversight, and it is recorded here so that it reads as one.

**Label Spec v2 §6 and §11 are now stale.** They describe two buckets behind `media.crimsonc9.com`. Lorin owns that document; the arrangement it describes no longer exists. CRI-26's own table and acceptance criteria were updated with this decision.

**`CONCEPT_media-pipeline.md` and `CONCEPT_C9-media-portal.md` remain known-stale**, as ADR-0012 already recorded. This ADR does not fix them; it changes the target they will eventually be corrected against.

## What was actually done, 2026-12-26

Executed against the Cloudflare account via API, not left as instructions:

- `c9-media` created with `cdn.crimsonc9.com` attached and active, `r2.dev` disabled.
- CORS set on `c9-media`: `GET`/`HEAD` from `crimsonc9.com`, `www.crimsonc9.com`, `staging.crimsonc9.com` and `localhost:3000`; allowed header `Range`; exposed `Content-Length`, `Content-Range`, `Accept-Ranges`, `ETag`. No bucket in the account had a CORS policy before this.
- The `Block hotlinking` WAF rule retargeted from `media.crimsonc9.com` to `cdn.crimsonc9.com`.
- `media.crimsonc9.com` detached and the empty `c9-label-media` deleted. Cloudflare removed the orphaned DNS record itself.

Verified end to end against the live host: a range request returned `206` with the correct `Content-Range`, a second request returned `cf-cache-status: HIT`, a foreign `Referer` was blocked with `403` while `crimsonc9.com` passed with `200`, and a CORS preflight returned `204` with the expected headers. The test object was deleted afterwards; `c9-media` is empty.

**Still outstanding:** two API tokens — Lorin's rescoped to `c9-media` + `c9-label-masters`, and a new one scoped to `c9-media` alone for the website server. Both are created by hand so that no secret passes through a transcript.
