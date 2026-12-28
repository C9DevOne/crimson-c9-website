import { type MigrateUpArgs, type MigrateDownArgs, sql } from "@payloadcms/db-postgres";

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "events_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"artists_id" integer
  );
  
  ALTER TABLE "events_lineup" DROP CONSTRAINT "events_lineup_artist_id_artists_id_fk";
  
  DROP INDEX "events_lineup_artist_idx";
  ALTER TABLE "events_rels" ADD CONSTRAINT "events_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "events_rels" ADD CONSTRAINT "events_rels_artists_fk" FOREIGN KEY ("artists_id") REFERENCES "public"."artists"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "events_rels_order_idx" ON "events_rels" USING btree ("order");
  CREATE INDEX "events_rels_parent_idx" ON "events_rels" USING btree ("parent_id");
  CREATE INDEX "events_rels_path_idx" ON "events_rels" USING btree ("path");
  CREATE INDEX "events_rels_artists_id_idx" ON "events_rels" USING btree ("artists_id");
  ALTER TABLE "events_lineup" DROP COLUMN "artist_id";
  ALTER TABLE "events_lineup" DROP COLUMN "start_time";
  ALTER TABLE "events_lineup" DROP COLUMN "set_type";
  DROP TYPE "public"."enum_events_lineup_set_type";
  -- Events have a day but no time now. Payload stores a day as 12:00 UTC.
  UPDATE "events" SET "date" = (("date" AT TIME ZONE 'Europe/Berlin')::date + time '12:00') AT TIME ZONE 'UTC';`);
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_events_lineup_set_type" AS ENUM('dj-set', 'live', 'b2b', 'visual', 'opening', 'closing');
  ALTER TABLE "events_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "events_rels" CASCADE;
  ALTER TABLE "events_lineup" ADD COLUMN "artist_id" integer;
  ALTER TABLE "events_lineup" ADD COLUMN "start_time" varchar;
  ALTER TABLE "events_lineup" ADD COLUMN "set_type" "enum_events_lineup_set_type";
  ALTER TABLE "events_lineup" ADD CONSTRAINT "events_lineup_artist_id_artists_id_fk" FOREIGN KEY ("artist_id") REFERENCES "public"."artists"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "events_lineup_artist_idx" ON "events_lineup" USING btree ("artist_id");`);
}
