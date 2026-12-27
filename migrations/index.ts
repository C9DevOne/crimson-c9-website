import * as migration_20260716_215159_initial_schema from "./20260716_215159_initial_schema";
import * as migration_20261227_163927_sync_collections from "./20261227_163927_sync_collections";
import * as migration_20261227_165050_media_prefix from "./20261227_165050_media_prefix";

export const migrations = [
  {
    up: migration_20260716_215159_initial_schema.up,
    down: migration_20260716_215159_initial_schema.down,
    name: "20260716_215159_initial_schema",
  },
  {
    up: migration_20261227_163927_sync_collections.up,
    down: migration_20261227_163927_sync_collections.down,
    name: "20261227_163927_sync_collections",
  },
  {
    up: migration_20261227_165050_media_prefix.up,
    down: migration_20261227_165050_media_prefix.down,
    name: "20261227_165050_media_prefix",
  },
];
