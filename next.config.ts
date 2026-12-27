import { withPayload } from "@payloadcms/next/withPayload";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Builds .next/standalone — a self-contained Node server, which is what the Dockerfile's
  // final stage copies instead of installing node_modules again. Same choice as c9-tickets.
  output: "standalone",

  reactCompiler: true,
  typedRoutes: true,
  cacheComponents: true,

  // `payload migrate` runs inside the container on start, and it needs the real source
  // files: the config graph is bundled into chunks by the build, but the CLI loads
  // `payload.config.ts` from disk. Next traces only what the server needs at request time,
  // so these have to be named explicitly or the slim final image cannot migrate.
  // Keeps these out of the server bundle so Node `require`s them at runtime, which is what
  // makes the trace put REAL packages in the image instead of the loose files the bundler
  // happened to reach. scripts/migrate.mjs imports `payload` by name, and a bare specifier
  // needs a package with a resolvable entry point — bundled fragments have none, which is
  // what `Cannot find package '/app/node_modules/payload/index.js'` was telling us.
  //
  // This is the mechanism Next documents for exactly this situation, not a workaround.
  // NOT @payloadcms/richtext-lexical: externalising it breaks the build, because the admin
  // route pulls its /rsc subpath, which imports react-image-crop's stylesheet, and Node
  // cannot load a .css file — ERR_UNKNOWN_FILE_EXTENSION while collecting page data. It has
  // to stay bundled, and it is copied in whole below instead.
  serverExternalPackages: ["payload", "@payloadcms/db-postgres", "sharp"],

  // The key is a glob matched against the route path, NOT a literal route name. An optional
  // catch-all like `/payload/admin/[[...segments]]` is full of characters picomatch treats as
  // syntax, and an unescaped one silently matches nothing — the include is simply ignored and
  // the files are missing only once the container runs. `/**` is deliberately the blunt
  // option: these are a handful of small text files, standalone dedupes them into one tree,
  // and a key that cannot quietly fail is worth more here than a precise one.
  outputFileTracingIncludes: {
    "/**": [
      "./migrations/**/*",
      "./scripts/migrate.mjs",
      // Copied as a whole package rather than externalised, for the reason above: the build
      // needs it bundled, while scripts/migrate.mjs needs a resolvable `@payloadcms/richtext-
      // lexical` at runtime because payload.config.ts calls lexicalEditor(). Both at once is
      // the only arrangement that satisfies the build and the migration. ~13 MB.
      //
      // Safe because the config's server entry does not touch CSS — verified locally, where
      // `payload migrate --disable-transpile` loads this exact graph under plain Node and
      // gets all the way to the database connection.
      "./node_modules/@payloadcms/richtext-lexical/**/*",
      "./src/payload.config.ts",
      "./src/collections/**/*",
      "./src/globals/**/*",
      "./src/access/**/*",
      "./src/lib/email.ts",
      "./src/payload-types.ts",
    ],
  },

  // allow local dev from network (phone)
  allowedDevOrigins: ["192.168.178.*"],

  // The admin and Payload's REST API never belong in a search index. Caddy sets this too
  // for the whole staging host; doing it here as well means it holds even if the proxy
  // config lags behind a deploy, and it covers /payload/api, which Caddy's rule does not.
  async headers() {
    return [
      {
        source: "/payload/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },

  images: {
    dangerouslyAllowLocalIP: true,
    remotePatterns: [
      {
        protocol: "http",
        hostname: "localhost",
      },
      {
        protocol: "https",
        hostname: "localhost",
      },
      {
        protocol: "https",
        hostname: "picsum.photos",
      },
      {
        protocol: "https",
        hostname: "**.backblazeb2.com",
      },
      {
        protocol: "https",
        hostname: "**.supabase.co",
      },
      {
        protocol: "https",
        hostname: "**.crimsonc9.com",
      },
    ],
  },
};

/**
 * Wires Payload's admin routes and bundler aliases into the Next build. Removed when the
 * CMS was decoupled for v1 (CRI-19) and restored here, now that `src/app/payload` is back
 * inside routing.
 */
export default withPayload(nextConfig);
