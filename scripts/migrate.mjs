/**
 * Applies pending Payload migrations, then exits. This is the container's first command.
 *
 * Why not `payload migrate`: the CLI lives in `node_modules/payload/bin.js`, which the
 * server never imports, so Next's file tracing leaves it out of the slim runtime image —
 * tracing collects individual files, not whole packages. Naming the CLI's files in
 * `outputFileTracingIncludes` would work until its own dependency graph needed something
 * else, and then again after that.
 *
 * So this calls what the CLI calls, which is only three things, and every one of them is
 * already in the image because the running server uses it:
 *
 *   process.env.PAYLOAD_MIGRATING = 'true'
 *   await payload.init({ config, disableOnInit: true })
 *   await payload.db.migrate()
 *
 * (see `node_modules/payload/dist/bin/migrate.js`). No extra dependency reaches the image,
 * and there is no second graph that can drift away from the server's.
 *
 * The config is imported as TypeScript directly: Node 26 strips the types itself, which is
 * also why every relative import in the config graph carries an explicit extension. Loading
 * it as ESM is what avoids the ERR_REQUIRE_ASYNC_MODULE crash described in
 * docs/TRAP_LORE.md — there is no `require()` anywhere in this path.
 */
import payload from "payload";

import config from "../src/payload.config.ts";

// Payload reads this to skip work that makes no sense mid-migration.
process.env.PAYLOAD_MIGRATING = "true";

await payload.init({ config, disableOnInit: true });

if (!payload.db) {
  throw new Error("No database adapter on the Payload instance — check DATABASE_URI.");
}

await payload.db.migrate();

// payload.init opens a connection pool; without this the process hangs with nothing to do
// and the container never gets to start the server.
process.exit(0);
