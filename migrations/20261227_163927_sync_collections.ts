import { type MigrateUpArgs, type MigrateDownArgs, sql } from "@payloadcms/db-postgres";

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_users_role" AS ENUM('admin', 'editor', 'artist', 'photographer');
  CREATE TABLE "unique_visitors" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"session_id" varchar NOT NULL,
  	"timestamp" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "artists_socials" ALTER COLUMN "platform" SET DATA TYPE text;
  DROP TYPE "public"."enum_artists_socials_platform";
  CREATE TYPE "public"."enum_artists_socials_platform" AS ENUM('instagram', 'soundcloud', 'spotify', 'youtube', 'residentadvisor', 'bandcamp', 'mixcloud', 'tiktok', 'facebook', 'twitter', 'other');
  ALTER TABLE "artists_socials" ALTER COLUMN "platform" SET DATA TYPE "public"."enum_artists_socials_platform" USING "platform"::"public"."enum_artists_socials_platform";
  ALTER TABLE "events_lineup" ALTER COLUMN "set_type" SET DATA TYPE text;
  DROP TYPE "public"."enum_events_lineup_set_type";
  CREATE TYPE "public"."enum_events_lineup_set_type" AS ENUM('dj-set', 'live', 'b2b', 'visual', 'opening', 'closing');
  ALTER TABLE "events_lineup" ALTER COLUMN "set_type" SET DATA TYPE "public"."enum_events_lineup_set_type" USING "set_type"::"public"."enum_events_lineup_set_type";
  ALTER TABLE "collaboration_requests" ALTER COLUMN "type" SET DATA TYPE text;
  DROP TYPE "public"."enum_collaboration_requests_type";
  CREATE TYPE "public"."enum_collaboration_requests_type" AS ENUM('collaboration', 'music-label', 'booking', 'support', 'other');
  ALTER TABLE "collaboration_requests" ALTER COLUMN "type" SET DATA TYPE "public"."enum_collaboration_requests_type" USING "type"::"public"."enum_collaboration_requests_type";
  ALTER TABLE "artists_genres" ALTER COLUMN "genre" SET NOT NULL;
  ALTER TABLE "artists_socials" ALTER COLUMN "platform" SET NOT NULL;
  ALTER TABLE "artists_socials" ALTER COLUMN "url" SET NOT NULL;
  ALTER TABLE "events_gallery" ALTER COLUMN "image_id" SET NOT NULL;
  ALTER TABLE "events_recordings" ALTER COLUMN "label" SET NOT NULL;
  ALTER TABLE "events_recordings" ALTER COLUMN "url" SET NOT NULL;
  ALTER TABLE "events_promo_materials" ALTER COLUMN "url" SET NOT NULL;
  ALTER TABLE "events_tags" ALTER COLUMN "tag" SET NOT NULL;
  ALTER TABLE "events" ALTER COLUMN "status" SET DEFAULT 'upcoming';
  ALTER TABLE "posts_tags" ALTER COLUMN "tag" SET NOT NULL;
  ALTER TABLE "social_links" ALTER COLUMN "instagram" SET DEFAULT 'https://instagram.com/crimsonc9';
  ALTER TABLE "social_links" ALTER COLUMN "soundcloud" SET DEFAULT 'https://soundcloud.com/crimsonc9';
  ALTER TABLE "social_links" ALTER COLUMN "youtube" SET DEFAULT 'https://www.youtube.com/@CrimsonC9';
  ALTER TABLE "social_links" ALTER COLUMN "whatsapp_community" SET DEFAULT 'https://chat.whatsapp.com/LhsIlkJzr0r1jH4oloBnuL';
  ALTER TABLE "users" ADD COLUMN "role" "enum_users_role" DEFAULT 'admin' NOT NULL;
  ALTER TABLE "artists" ADD COLUMN "user_id" integer;
  ALTER TABLE "events_gallery" ADD COLUMN "caption" varchar;
  ALTER TABLE "media" ADD COLUMN "uploaded_by_id" integer;
  ALTER TABLE "media" ADD COLUMN "sizes_thumbnail_url" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_thumbnail_width" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_thumbnail_height" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_thumbnail_mime_type" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_thumbnail_filesize" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_thumbnail_filename" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_card_url" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_card_width" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_card_height" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_card_mime_type" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_card_filesize" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_card_filename" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_hero_url" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_hero_width" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_hero_height" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_hero_mime_type" varchar;
  ALTER TABLE "media" ADD COLUMN "sizes_hero_filesize" numeric;
  ALTER TABLE "media" ADD COLUMN "sizes_hero_filename" varchar;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "unique_visitors_id" integer;
  CREATE INDEX "unique_visitors_session_id_idx" ON "unique_visitors" USING btree ("session_id");
  CREATE INDEX "unique_visitors_timestamp_idx" ON "unique_visitors" USING btree ("timestamp");
  CREATE INDEX "unique_visitors_updated_at_idx" ON "unique_visitors" USING btree ("updated_at");
  CREATE INDEX "unique_visitors_created_at_idx" ON "unique_visitors" USING btree ("created_at");
  ALTER TABLE "artists" ADD CONSTRAINT "artists_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "media" ADD CONSTRAINT "media_uploaded_by_id_users_id_fk" FOREIGN KEY ("uploaded_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_unique_visitors_fk" FOREIGN KEY ("unique_visitors_id") REFERENCES "public"."unique_visitors"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "artists_user_idx" ON "artists" USING btree ("user_id");
  CREATE INDEX "media_uploaded_by_idx" ON "media" USING btree ("uploaded_by_id");
  CREATE INDEX "media_sizes_thumbnail_sizes_thumbnail_filename_idx" ON "media" USING btree ("sizes_thumbnail_filename");
  CREATE INDEX "media_sizes_card_sizes_card_filename_idx" ON "media" USING btree ("sizes_card_filename");
  CREATE INDEX "media_sizes_hero_sizes_hero_filename_idx" ON "media" USING btree ("sizes_hero_filename");
  CREATE INDEX "payload_locked_documents_rels_unique_visitors_id_idx" ON "payload_locked_documents_rels" USING btree ("unique_visitors_id");`);
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "unique_visitors" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "unique_visitors" CASCADE;
  ALTER TABLE "artists" DROP CONSTRAINT "artists_user_id_users_id_fk";
  
  ALTER TABLE "media" DROP CONSTRAINT "media_uploaded_by_id_users_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_unique_visitors_fk";
  
  ALTER TABLE "artists_socials" ALTER COLUMN "platform" SET DATA TYPE text;
  DROP TYPE "public"."enum_artists_socials_platform";
  CREATE TYPE "public"."enum_artists_socials_platform" AS ENUM('instagram', 'soundcloud', 'spotify', 'youtube', 'resident-advisor', 'website');
  ALTER TABLE "artists_socials" ALTER COLUMN "platform" SET DATA TYPE "public"."enum_artists_socials_platform" USING "platform"::"public"."enum_artists_socials_platform";
  ALTER TABLE "events_lineup" ALTER COLUMN "set_type" SET DATA TYPE text;
  DROP TYPE "public"."enum_events_lineup_set_type";
  CREATE TYPE "public"."enum_events_lineup_set_type" AS ENUM('live', 'dj set', 'hybrid', 'b2b');
  ALTER TABLE "events_lineup" ALTER COLUMN "set_type" SET DATA TYPE "public"."enum_events_lineup_set_type" USING "set_type"::"public"."enum_events_lineup_set_type";
  ALTER TABLE "collaboration_requests" ALTER COLUMN "type" SET DATA TYPE text;
  DROP TYPE "public"."enum_collaboration_requests_type";
  CREATE TYPE "public"."enum_collaboration_requests_type" AS ENUM('booking', 'collaboration', 'volunteer', 'other');
  ALTER TABLE "collaboration_requests" ALTER COLUMN "type" SET DATA TYPE "public"."enum_collaboration_requests_type" USING "type"::"public"."enum_collaboration_requests_type";
  DROP INDEX "artists_user_idx";
  DROP INDEX "media_uploaded_by_idx";
  DROP INDEX "media_sizes_thumbnail_sizes_thumbnail_filename_idx";
  DROP INDEX "media_sizes_card_sizes_card_filename_idx";
  DROP INDEX "media_sizes_hero_sizes_hero_filename_idx";
  DROP INDEX "payload_locked_documents_rels_unique_visitors_id_idx";
  ALTER TABLE "artists_genres" ALTER COLUMN "genre" DROP NOT NULL;
  ALTER TABLE "artists_socials" ALTER COLUMN "platform" DROP NOT NULL;
  ALTER TABLE "artists_socials" ALTER COLUMN "url" DROP NOT NULL;
  ALTER TABLE "events_gallery" ALTER COLUMN "image_id" DROP NOT NULL;
  ALTER TABLE "events_recordings" ALTER COLUMN "label" DROP NOT NULL;
  ALTER TABLE "events_recordings" ALTER COLUMN "url" DROP NOT NULL;
  ALTER TABLE "events_promo_materials" ALTER COLUMN "url" DROP NOT NULL;
  ALTER TABLE "events_tags" ALTER COLUMN "tag" DROP NOT NULL;
  ALTER TABLE "events" ALTER COLUMN "status" SET DEFAULT 'draft';
  ALTER TABLE "posts_tags" ALTER COLUMN "tag" DROP NOT NULL;
  ALTER TABLE "social_links" ALTER COLUMN "instagram" DROP DEFAULT;
  ALTER TABLE "social_links" ALTER COLUMN "soundcloud" DROP DEFAULT;
  ALTER TABLE "social_links" ALTER COLUMN "youtube" DROP DEFAULT;
  ALTER TABLE "social_links" ALTER COLUMN "whatsapp_community" DROP DEFAULT;
  ALTER TABLE "users" DROP COLUMN "role";
  ALTER TABLE "artists" DROP COLUMN "user_id";
  ALTER TABLE "events_gallery" DROP COLUMN "caption";
  ALTER TABLE "media" DROP COLUMN "uploaded_by_id";
  ALTER TABLE "media" DROP COLUMN "sizes_thumbnail_url";
  ALTER TABLE "media" DROP COLUMN "sizes_thumbnail_width";
  ALTER TABLE "media" DROP COLUMN "sizes_thumbnail_height";
  ALTER TABLE "media" DROP COLUMN "sizes_thumbnail_mime_type";
  ALTER TABLE "media" DROP COLUMN "sizes_thumbnail_filesize";
  ALTER TABLE "media" DROP COLUMN "sizes_thumbnail_filename";
  ALTER TABLE "media" DROP COLUMN "sizes_card_url";
  ALTER TABLE "media" DROP COLUMN "sizes_card_width";
  ALTER TABLE "media" DROP COLUMN "sizes_card_height";
  ALTER TABLE "media" DROP COLUMN "sizes_card_mime_type";
  ALTER TABLE "media" DROP COLUMN "sizes_card_filesize";
  ALTER TABLE "media" DROP COLUMN "sizes_card_filename";
  ALTER TABLE "media" DROP COLUMN "sizes_hero_url";
  ALTER TABLE "media" DROP COLUMN "sizes_hero_width";
  ALTER TABLE "media" DROP COLUMN "sizes_hero_height";
  ALTER TABLE "media" DROP COLUMN "sizes_hero_mime_type";
  ALTER TABLE "media" DROP COLUMN "sizes_hero_filesize";
  ALTER TABLE "media" DROP COLUMN "sizes_hero_filename";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "unique_visitors_id";
  DROP TYPE "public"."enum_users_role";`);
}
