import { APIError, type CollectionConfig } from "payload";
import { isAnyUser } from "../access/index.ts";
import { mediaPrefix, mediaStorageReady } from "../lib/media-storage.ts";
import { MAX_IMAGE_MB } from "../lib/upload-limit.ts";

export const Media: CollectionConfig = {
  slug: "media",
  labels: {
    singular: { de: "Bild", en: "Image" },
    plural: { de: "Bilder", en: "Images" },
  },
  admin: {
    group: { de: "Inhalte", en: "Content" },
    description: {
      de: `Bilder bis ${MAX_IMAGE_MB} MB. Bei größeren bietet das CMS an, sie zu verkleinern.`,
      en: `Images up to ${MAX_IMAGE_MB} MB. For larger ones the CMS offers to shrink them.`,
    },
  },
  access: {
    read: () => true,
    create: isAnyUser,
    update: ({ req }) => {
      const user = req.user;
      if (!user) return false;
      if (user.role === "admin" || user.role === "editor") return true;
      return {
        uploadedBy: {
          equals: user.id,
        },
      };
    },
    delete: ({ req }) => {
      const user = req.user;
      if (!user) return false;
      if (user.role === "admin" || user.role === "editor") return true;
      return {
        uploadedBy: {
          equals: user.id,
        },
      };
    },
  },
  hooks: {
    beforeOperation: [
      ({ args, operation, req }) => {
        // Without storage the file would land in the container and vanish with the next deploy.
        // Refusing is better than losing it later. Local dev keeps writing to public/media.
        const writesFile = Boolean(req.file) && (operation === "create" || operation === "update");
        if (writesFile && !mediaStorageReady && process.env.NODE_ENV === "production") {
          throw new APIError("Media storage is not configured, see S3_* in .env.", 503, null, true);
        }
        // Payload looks for a free filename in the folder the request names, but the file goes to
        // ours. Dropping the request's folder keeps an upload from replacing an existing image.
        if ((operation === "create" || operation === "update") && args.data) {
          return { ...args, data: { ...args.data, prefix: undefined } };
        }
      },
    ],
  },
  upload: {
    staticDir: "public/media",
    imageSizes: [
      {
        name: "thumbnail",
        width: 400,
        height: 300,
        position: "centre",
      },
      {
        name: "card",
        width: 768,
        height: 512,
        position: "centre",
      },
      {
        name: "hero",
        width: 1920,
        height: 1080,
        position: "centre",
      },
    ],
    adminThumbnail: "thumbnail",
    mimeTypes: ["image/*"],
  },
  fields: [
    {
      name: "alt",
      type: "text",
      required: true,
      label: { de: "Bildbeschreibung", en: "Image description" },
      admin: {
        description: {
          de: "Ein Satz, was zu sehen ist. Screenreader lesen ihn Menschen vor, die das Bild nicht sehen.",
          en: "One sentence on what it shows. Screen readers read it to people who cannot see the image.",
        },
      },
    },
    {
      // The folder in the bucket, read by the storage plugin. Set by the server and nobody else:
      // the label's audio lives in the same bucket, and a request that could pick its own
      // prefix could overwrite it.
      name: "prefix",
      type: "text",
      admin: { hidden: true, readOnly: true },
      hooks: {
        beforeChange: [
          ({ operation, originalDoc }) =>
            operation === "create" ? mediaPrefix : (originalDoc?.prefix ?? mediaPrefix),
        ],
      },
    },
    {
      name: "uploadedBy",
      type: "relationship",
      relationTo: "users",
      label: "Uploaded By",
      admin: {
        readOnly: true,
        position: "sidebar",
      },
      hooks: {
        beforeChange: [
          ({ req, operation }) => {
            if (operation === "create" && req?.user) {
              return req.user.id;
            }
          },
        ],
      },
    },
  ],
};
