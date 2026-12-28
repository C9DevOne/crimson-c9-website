import * as migration_20260716_215159_initial_schema from "./20260716_215159_initial_schema";
import * as migration_20261227_163927_sync_collections from "./20261227_163927_sync_collections";
import * as migration_20261227_165050_media_prefix from "./20261227_165050_media_prefix";
import * as migration_20261227_233321_payload_3_97 from "./20261227_233321_payload_3_97";
import * as migration_20261227_233832_media_object_key from "./20261227_233832_media_object_key";
import * as migration_20261227_234724_simpler_events from "./20261227_234724_simpler_events";
import * as migration_20261228_003622_event_lineup_slots from "./20261228_003622_event_lineup_slots";
import * as migration_20261228_162305_event_instagram_recap from "./20261228_162305_event_instagram_recap";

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
  {
    up: migration_20261227_233321_payload_3_97.up,
    down: migration_20261227_233321_payload_3_97.down,
    name: "20261227_233321_payload_3_97",
  },
  {
    up: migration_20261227_233832_media_object_key.up,
    down: migration_20261227_233832_media_object_key.down,
    name: "20261227_233832_media_object_key",
  },
  {
    up: migration_20261227_234724_simpler_events.up,
    down: migration_20261227_234724_simpler_events.down,
    name: "20261227_234724_simpler_events",
  },
  {
    up: migration_20261228_003622_event_lineup_slots.up,
    down: migration_20261228_003622_event_lineup_slots.down,
    name: "20261228_003622_event_lineup_slots",
  },
  {
    up: migration_20261228_162305_event_instagram_recap.up,
    down: migration_20261228_162305_event_instagram_recap.down,
    name: "20261228_162305_event_instagram_recap",
  },
];
