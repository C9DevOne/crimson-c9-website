import { buildConfig } from "payload";
import { postgresAdapter } from "@payloadcms/db-postgres";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import sharp from "sharp";
import path from "path";
import { fileURLToPath } from "url";

// Collections
import { Users } from "./collections/Users.ts";
import { Artists } from "./collections/Artists.ts";
import { Events } from "./collections/Events.ts";
import { adminTheme } from "./lib/admin-theme.ts";
import { de } from "@payloadcms/translations/languages/de";
import { en } from "@payloadcms/translations/languages/en";
import { Releases } from "./collections/Releases.ts";
import { Posts } from "./collections/Posts.ts";
import { CollaborationRequests } from "./collections/CollaborationRequests.ts";
import { Media } from "./collections/Media.ts";
import { UniqueVisitors } from "./collections/UniqueVisitors.ts";

// Globals
import { SiteSettings } from "./globals/SiteSettings.ts";
import { SocialLinks } from "./globals/SocialLinks.ts";

import { mediaStorage } from "./lib/media-storage.ts";
import { MAX_IMAGE_BYTES, MAX_IMAGE_MB } from "./lib/upload-limit.ts";
import { HomepageFeatured } from "./globals/HomepageFeatured.ts";

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);

// Fail fast with an actionable message in local dev, instead of a cryptic Payload
// internal error surfacing later, deep inside whichever route first calls getPayload().
// Guarded to non-production so it can never break the Docker build, which runs with
// NODE_ENV=production and has no database to point at.
if (process.env.NODE_ENV !== "production") {
  const missing = ["DATABASE_URI", "PAYLOAD_SECRET"].filter((name) => !process.env[name]);
  if (missing.length > 0) {
    throw new Error(
      `Missing required env var(s): ${missing.join(", ")}.\n` +
        `Copy .env.example to .env.local and fill them in. DATABASE_URI should point at a ` +
        `LOCAL database — never at prod or staging. See docs/TRAP_LORE.md.`,
    );
  }
}

// Imported rather than read from disk, so the build carries the migrations into the
// standalone image. Only inside Next, though: `payload migrate:create` rewrites
// migrations/index.ts without file extensions every time. The bundler resolves those, but the
// Payload CLI loads this file with plain Node, which does not, and it reads the folder itself.
const prodMigrations = process.env.NEXT_RUNTIME
  ? (await import("../migrations/index.ts")).migrations
  : undefined;

// The canonical server URL. Set per stage in the server-side .env — prod and staging are
// different hostnames and Payload uses this for CORS, email links and media URLs, so it
// cannot be inferred. Falls back to localhost for dev.
//
// The old VERCEL_URL fallback is gone: the site has run in Docker on Hetzner since CRI-20
// and that variable is never set any more, so it was a branch that could only mislead.
const serverURL = process.env.NEXT_PUBLIC_SERVER_URL || "http://localhost:3000";

/**
 * True only when DATABASE_URI names a loopback host. Used to gate dev push, so that
 * enabling it cannot reach a stage database even if someone sets the flag and forgets it.
 */
function isLocalDatabase(): boolean {
  try {
    const host = new URL(process.env.DATABASE_URI ?? "").hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "::1";
  } catch {
    return false;
  }
}

export default buildConfig({
  // Image resizer adapter required by Payload for media image resizing
  sharp,

  // Canonical URL — required for CORS, email links, and media URLs to work in production
  serverURL,

  // Must match the folder, src/app/payload. Payload's defaults are /admin and /api; without
  // this the admin links to pages that do not exist and every REST call answers 404. One
  // shared prefix also lets the proxy put the team login in front of the whole CMS with a
  // single rule, while the site's own public /api/* routes stay open.
  routes: {
    admin: "/payload/admin",
    api: "/payload/api",
  },

  // Admin panel configuration
  admin: {
    importMap: {
      // Payload looks for the folder `(payload)`; ours is a real path segment, `payload`.
      importMapFile: path.resolve(dirname, "app/payload/admin/importMap.js"),
    },
    user: "users",
    components: {
      // Asks before uploading an image above the limit, and shrinks it in the browser.
      providers: ["/src/components/admin/ShrinkLargeImages.tsx#ShrinkLargeImages"],
    },
    meta: {
      titleSuffix: "— CrimsonC9 CMS",
    },
  },

  // German first, English for whoever prefers it: everyone picks their language under Account.
  i18n: { fallbackLanguage: "de", supportedLanguages: { de, en } },

  // In the order of the menu: what editors use most comes first.
  collections: [
    Events,
    Artists,
    Media,
    Releases,
    Posts,
    CollaborationRequests,
    Users,
    UniqueVisitors,
  ],

  // All globals
  globals: [SiteSettings, SocialLinks, HomepageFeatured],

  // Rich text editor
  editor: lexicalEditor(),

  // Postgres adapter. Each stage has its own container on the `intern` network (ADR-0011),
  // so DATABASE_URI is a plain `postgres://website:…@db:5432/website` — no pooler, no shared
  // database. The Supabase pooler ports this comment used to describe are gone with it.
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URI || "",
    },
    // Migrations are never run from a build. Builds fire on every push, run concurrently,
    // and happen for code that never ships; a failed build is harmless, a half-applied
    // migration is not. See docs/WORKING_LOG.md and docs/TRAP_LORE.md.
    //
    // `push` lets Payload sync collection changes straight into a schema without writing a
    // migration file. It is genuinely useful while editing collections — and it is also what
    // wrecked the migration history once already: it was gated on NODE_ENV === "development",
    // which is true for `npm run dev` no matter WHICH database DATABASE_URI names, and the
    // one it named was shared with production. All that survives of that schema is a single
    // `payload_migrations` row reading `name: dev, batch: -1`.
    //
    // So it now takes two deliberate things: opting in by name, and a database that is
    // demonstrably local. NODE_ENV alone can no longer switch it on.
    push: process.env.PAYLOAD_DEV_PUSH === "true" && isLocalDatabase(),

    // Applies pending migrations while Payload connects, and only when NODE_ENV is
    // production (@payloadcms/db-postgres/dist/connect.js). This is how the container
    // migrates: no `payload migrate`, no CLI in the image, no second image.
    //
    // On its own this would run lazily, on the first request that touches Payload — the
    // container would already be healthy, and a broken migration would surface as a 500
    // instead of a failed deploy. src/instrumentation.ts is what prevents that: it forces
    // initialisation at startup, before the server accepts requests, so a failure still
    // costs nothing more than a rollback to PREV.
    prodMigrations,
  }),

  // TypeScript type generation output
  typescript: {
    outputFile: path.resolve(dirname, "payload-types.ts"),
  },

  // Secret for JWT signing — PAYLOAD_SECRET must be set in environment
  secret: process.env.PAYLOAD_SECRET || "",

  // Uploads go to Cloudflare R2, see src/lib/media-storage.ts.
  plugins: [mediaStorage, adminTheme],
  upload: {
    // Enough for a full-size camera JPEG. The whole file sits in memory while its smaller sizes
    // are made, and the container has 512 MB, so this is not a number to raise casually.
    // Usually nobody gets this far: the CMS offers to shrink larger images before the upload.
    limits: { fileSize: MAX_IMAGE_BYTES },
    responseOnLimit: `Das Bild ist größer als ${MAX_IMAGE_MB} MB. Bitte kleiner exportieren und neu hochladen.`,
  },
});
