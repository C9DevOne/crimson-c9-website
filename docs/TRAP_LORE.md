# Trap Lore

_Status: Current — 2026-08-23_

A running list of mistakes, pitfalls, and "how tf did that just happen" moments already lived through on this project — kept so nobody has to learn them the hard way twice.

**How this differs from an ADR:** an ADR records a decision that was deliberately made, with alternatives weighed. A trap isn't a decision — it's just something that bit someone, with no upside to consider. No template, no status field, no ceremony. If it made you go _grrr_, it belongs here.

**Adding an entry:** short is fine. What happened, why it's a trap, what to do instead — and feel free to put your name on more complex issues so people know who to ask when they run into the same stuff. Open a PR against this file same as any other change.

---

### `npm audit fix --force` (Aaron)

**What happened:** Run during a routine dependency audit. Silently downgraded Next.js from v15 to v9.3.3, breaking large parts of the App Router setup along with it.

**Why it's a trap:** `--force` doesn't respect major-version boundaries — it resolves every flagged vulnerability regardless of how large a version jump that requires. For a fast-moving framework, that can mean a multi-major-version downgrade with zero warning.

**Do this instead:** Run `npm audit fix` without `--force`, and review anything it flags manually. If a dependency genuinely needs a major bump, do it as its own deliberate step, and test immediately after.

---

### Hardcoded colour values

**What happened:** Shows up in review periodically — a component ships with `#b22425`, `rgba(220,20,60,…)` or similar typed directly into a class or style, instead of `var(--brand-crimson)`.

**Why it's a trap:** It quietly defeats the token system ([`VISION.md`](./VISION.md) §4). The palette can look correct today and still be an invisible liability — if a token value ever changes, hardcoded copies don't update with it, and nothing will warn you they exist.

**Do this instead:** Always reference the CSS variable. If a colour you need isn't tokenised yet, flag it and ask before inventing a value.

---

### Adding a new dependency without checking first

**What happened:** Less a single incident, more a recurring temptation — a library looks like it'll save an afternoon, gets added, and either duplicates something already in the stack or quietly conflicts with an existing choice.

**Why it's a trap:** The stack is deliberately scoped, not accumulated ([`VISION.md`](./VISION.md) §5 — own your data, own your stack). Every dependency added is something the whole team now depends on staying maintained, secure, and compatible with everything else.

**Do this instead:** Ask before adding anything new, even something that looks small or obviously useful.

---

### A Vercel dashboard setting silently overriding `package.json`

**What happened:** `package.json` has `"build": "next build"` and always has — checked the full history, `migrate` was never in it. But Vercel was running `npm run migrate && next build`, because a **Build Command override was set in the dashboard** and never removed. `WORKING_LOG.md` recorded the repo as correct and treated the matter as settled. Every Preview build was running migrations against the live database for weeks, and nobody could see it by reading the repo.

**Why it's a trap:** Vercel's project settings silently take precedence over `package.json`. Nothing in the repo hints that an override exists, so reading the code tells you the wrong thing with total confidence. Worse, it's invisible to code review — the one process that would otherwise catch it.

**Do this instead:** When deployment behaviour doesn't match what the repo says, **check the dashboard before trusting the repo.** The build log's `Running "..."` line is the ground truth for what actually executes — read it, don't assume. If a setting has to be overridden in the dashboard, say so in the repo so the next person knows to look.

---

### A pinned Node version expiring underneath you

**What happened:** `engines: { node: "20.x" }` was added in [#9](https://github.com/C9DevOne/crimson-c9-website/pull/9) to fix `payload migrate` crashing with `ERR_REQUIRE_ASYNC_MODULE`. It was the right fix — Node 20 has no `require(esm)`, so the error can't occur. It worked. Then it stopped, with no commit and no config change: Node 20 reached end-of-life, Vercel builds moved to Node 24, and the pin quietly stopped being honoured.

**Why it's a trap:** A version pin looks permanent and isn't. Pinning to an LTS release buys you exactly as long as that release is supported, and the expiry arrives as a mystery breakage in unrelated work — in this case surfacing on a docs-only PR that touched no code at all.

**Do this instead:** Treat a version pin as a dated workaround, not a fix. Write down _why_ it's pinned and what the real fix would be, so the next person doesn't have to reverse-engineer the reasoning from a one-line commit. And when something breaks with no corresponding change on your side, suspect the platform.

---

### The same `payload migrate` crash, three Node majors later

**What happened:** `payload migrate` on Node 26 fails with `ERR_REQUIRE_ASYNC_MODULE` — the exact error the Node 20 pin above was added to fix. The pin expired, nobody re-ran the command (Payload had been out of routing since CRI-19), and the breakage sat there undetected for months. Confirmed on 2026-12-27 on Node v26.7.0: `@payloadcms/richtext-lexical/dist/index.js` has a top-level await, and Payload's CLI loads `payload.config.ts` through tsx's **CommonJS** require hook, so `require()` meets an async ESM graph and throws.

**Why it's a trap:** The CMS not being in routing meant nothing exercised the migration path, so the one command that absolutely must work on deploy day was the one command nobody could see was broken. A pinned-and-expired workaround leaves no trace of its own expiry.

**Do this instead:** `payload migrate --disable-transpile` — already wired into `npm run migrate`. The flag skips tsx entirely and lets **Node 26 strip the types itself**, which loads the config as ESM, where top-level await is simply legal. This needs every relative import in the config graph to carry an explicit extension (`./collections/Users.ts`, `../access/index.ts`), because native ESM does not guess extensions or resolve directory imports — hence `allowImportingTsExtensions` in `tsconfig.json`. `--use-swc` gets as far but no further; registering tsx as an ESM loader (`NODE_OPTIONS=--import tsx/esm`) does not help, because the CLI still requires the config.

Worth knowing: this is a fix in the right direction rather than another dated pin. It removes a transpiler from the path instead of freezing a version, so the next Node major is less likely to take it out again.

---

### `npm run dev` rewriting a shared database's schema

**What happened:** `payload_migrations` on the shared database contains one row: `name: dev`, `batch: -1`. That's Payload's marker for a schema built by **dev push**, not by a migration. `payload.config.ts` sets `push: process.env.NODE_ENV === "development"`, so running `npm run dev` against that `DATABASE_URI` let Payload alter the live schema directly — no migration file, no prompt, no record beyond that single row.

**Why it's a trap:** Dev push is a genuinely good feature — it's what makes iterating on collections fast. The danger is entirely in _which database it's pointed at_, and that's set in `.env.local`, which nobody reviews and nobody else can see. The failure is silent and cumulative: the schema drifts from the migration files in the repo, and nothing ever warns you.

**Do this instead:** **Never point local dev at the production database.** Use a separate one. If you're unsure which yours is aimed at, check `.env.local` before running `npm run dev` — by the time you notice, the schema has already changed.

---

### `npm run dev` failing silently after `npm install` (Aaron)

**What happened:** `npm run dev` crashed at startup with no obvious cause. `npm install` itself completed and only printed warnings — `npm warn install-scripts sharp@0.34.5 (install: node install/check.js || npm run build)` among them, easy to skim past. As of npm 12, install scripts are **blocked by default** unless a package is explicitly allowlisted — `npm install` silently skips them rather than failing. `sharp`'s install script is what fetches its native binary; skipped, the package exists on disk with no working binary behind it. `payload.config.ts` imports `sharp` directly and eagerly (`import sharp from "sharp"`, passed straight into `buildConfig`), so the crash happens the moment the dev server tries to load the config — immediately, every time.

**Why it's a trap:** Nothing about the failure points at the cause. The actual error is a native-binary import failure deep in Payload's config loading; the real cause is a warning printed during a completely different command, minutes earlier, that looked like routine `npm install` noise. Anyone on npm 12+ doing a first-time clone will hit this.

**Do this instead:**

```bash
npm install-scripts approve sharp
npm install
npm run dev
```

The `approve` step only updates the allowlist (see `allowScripts` in `package.json`) — the second `npm install` is what actually runs the now-permitted script and fetches the real binary. If `npm run dev` still fails after a fresh install, check for this warning before assuming something else is wrong.

**Do NOT** reach for `npm audit fix --force` here or on any of the other packages this warning lists — see the entry above. Nothing about this problem needs it.

---

### A hand-spliced `DATABASE_URI` after a password reset (Aaron)

**What happened:** Local `npm run dev`, and every Payload-backed route, failed with `password authentication failed for user "postgres"` (Postgres error `28P01`) — even after resetting the Supabase database password and updating `DATABASE_URI` in all three Vercel environments. The database itself was healthy and reachable the whole time; this was purely a credentials mismatch, and it took several reset attempts to actually land. Root cause: the connection string was being rebuilt by hand each time — grab the new password, splice it into an old copied string — rather than copying the complete, freshly-generated string straight from Supabase's own **Connect** button. That's an easy way to lose a character (a dropped `@`, a stale host, a leftover placeholder) without noticing, and resetting the password _again_ silently invalidates whatever was copied before, so two supposedly-current strings can quietly stop matching each other.

**Why it's a trap:** Every piece of a hand-built connection string can look completely plausible — right username format, right host, right port — while the password itself is stale. The format doesn't tell you anything is wrong; only an actual connection attempt does.

**Do this instead:** When `DATABASE_URI` needs a new password, reset it once, then copy the **entire connection string as a single block** from Supabase's Connect modal — never splice a new password into an old string by hand. Two diagnostics worth keeping around:

```bash
# Confirms the string's *shape* is right without ever printing the password itself
node --env-file=.env.local -e "const u=new URL(process.env.DATABASE_URI);console.log('username:',u.username,'| host:',u.hostname,'| port:',u.port,'| password length:',u.password.length)"

# Tests the raw credential in isolation, bypassing Payload entirely — narrows
# "is this a Payload problem or a credentials problem" in one step
node -e "
const { Client } = require('pg');
new Client({ connectionString: 'CONNECTION_STRING_HERE' }).connect()
  .then(c => { console.log('CONNECTED OK'); return c.end(); })
  .catch(e => console.log('CONNECT FAILED:', e.message));
"
```

If the Direct and Pooler connection strings ever report a different password length despite supposedly being copied at the same time, the password's been reset again since one of them was grabbed — go back to the Connect modal and copy both fresh, together.

---

_Shit made you go grrr? Add it above — make the trap lore live on._

## Payload's CLI cannot run inside a slim standalone image

**2026-12-27.** Having fixed `payload migrate` on Node 26, the obvious next step was to run it
as the container's first command, the way c9-tickets runs its own migration. Five CI rounds
later it still did not work, each round fixing one layer and uncovering the next:

1. `payload/bin.js` missing — Next's tracing collects individual files, not whole packages,
   and the server never imports the CLI.
2. The replacement script missing too — the `outputFileTracingIncludes` key is a **glob**, and
   `/payload/admin/[[...segments]]` is mostly characters picomatch treats as syntax. An
   unescaped key matches nothing, silently. No warning at build time, no warning at deploy.
3. `payload/index.js` missing — traced fragments are not a package and have no entry point, so
   a bare `import … from "payload"` has nothing to resolve.
4. The build itself broke once `@payloadcms/richtext-lexical` was marked external: the admin
   route pulls its `/rsc` subpath, which imports a stylesheet, and Node cannot load `.css`.
5. `@lexical/rich-text` missing — the first of roughly twenty sibling packages.

**The lesson is structural, not incidental.** A standalone image holds a _bundled server_, not
an installable dependency tree. Payload's own tooling needs the tree. Rebuilding it piece by
piece is the fat-image option arrived at slowly, and there is no point at which it bottoms out.

**What works instead:** `prodMigrations` on the Postgres adapter. The migrations are _imported
by the config_, so the build carries them into the image by itself, and Payload applies them
while it connects — no CLI, no second image, no `node_modules` surgery. Pair it with
`src/instrumentation.ts`, or the migration runs lazily on the first request instead of at
startup and a failure stops being a rollback.

**The cheaper lesson:** one web search found `prodMigrations` in under a minute, after forty
minutes of CI. For anything architectural, look up how the problem is normally solved before
building — reading the installed package's own source counts, and is often faster still.

## A healthy container says nothing about the CMS

**2026-12-27.** With migrations finally running at startup, CI was green and the CMS was still
completely broken, four times over. `/api/health` never touches Payload, so none of it showed:

1. **Wrong prefix.** The folder used to be the route group `(payload)`, which is not part of the
   URL. As plain `payload` everything moved under `/payload`, while Payload still assumed
   `/admin` and `/api`. `routes` in `payload.config.ts` has to match the folder.
2. **Redirected away.** `src/proxy.ts` sends every production path that is not on its list to
   `/`. Any new public route has to be added there, and development never shows the problem.
3. **Missing migration.** The collections had moved on since July without one, so the first
   query failed with `column users.role does not exist`.

4. **Blank admin.** Adding the S3 plugin left `src/app/payload/admin/importMap.js` without its
   component. The plugin wraps the whole admin, a missing component renders as nothing, so the
   page was white with a 200. The HTML looks the same either way, because Payload draws the
   admin in the browser, so CI could not see it; a person opening staging did.

**What catches it now:** CI calls the CMS API and an admin page in the real image, and fails when
a schema change has no migration, when the import map is stale, or when the log reports a
component missing from it. Whether a page _looks_ right still takes a browser.

**After adding a plugin or an admin component:** run
`npx payload generate:importmap --disable-transpile`, then format.

**When creating a migration:** run `npx payload migrate:create <name> --disable-transpile`, then
change the generated import to `type MigrateUpArgs, type MigrateDownArgs`. Node strips types
without resolving them, so the unmarked import breaks `npm run migrate`. Leave
`migrations/index.ts` alone: Payload rewrites it every time.
