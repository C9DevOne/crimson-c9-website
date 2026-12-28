import { s3Storage } from "@payloadcms/storage-s3";

/**
 * Where uploads from the CMS go: Cloudflare R2, one bucket for all public media (ADR-0014),
 * read back through cdn.crimsonc9.com.
 *
 * All stages share the bucket, and a stage only knows the filenames in its own database. The
 * prefix is what stops an upload on staging from overwriting a production image of the same
 * name, so it is required like the credentials are and has no default.
 */
const {
  S3_ENDPOINT = "",
  S3_BUCKET = "",
  S3_PREFIX = "",
  S3_ACCESS_KEY_ID = "",
  S3_SECRET_ACCESS_KEY = "",
} = process.env;

const MEDIA_ORIGIN = "https://cdn.crimsonc9.com";

export const mediaPrefix = S3_PREFIX;

export const mediaStorageReady = Boolean(
  S3_ENDPOINT && S3_BUCKET && S3_PREFIX && S3_ACCESS_KEY_ID && S3_SECRET_ACCESS_KEY,
);

/** Files straight from the CDN: Payload's own file route sits behind the team login. */
export function mediaUrl(filename: string, prefix?: string | null): string {
  const path = [...(prefix ?? "").split("/"), filename].filter(Boolean);
  return `${MEDIA_ORIGIN}/${path.map(encodeURIComponent).join("/")}`;
}

/**
 * No `prefix` option on purpose. The plugin would add its own field and write the value into
 * the column's SQL default, so staging and production would need different migrations. The
 * Media collection owns the field instead; the plugin reads it from the document.
 */
export const mediaStorage = s3Storage({
  enabled: mediaStorageReady,
  // The plugin's columns exist with and without storage. Otherwise the schema would depend on
  // the environment, and a migration created without S3_* would miss them.
  alwaysInsertFields: true,
  bucket: S3_BUCKET,
  collections: {
    media: {
      disablePayloadAccessControl: true,
      generateFileURL: ({ filename, prefix }) => mediaUrl(filename, prefix),
    },
  },
  config: {
    endpoint: S3_ENDPOINT,
    region: "auto",
    forcePathStyle: true,
    credentials: { accessKeyId: S3_ACCESS_KEY_ID, secretAccessKey: S3_SECRET_ACCESS_KEY },
    // Newer AWS SDKs otherwise wrap uploads in aws-chunked encoding for a checksum R2 does not
    // need, which is the usual reason S3 clients fail against it.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  },
});
