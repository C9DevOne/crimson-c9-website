import type { CollectionConfig } from "payload";
import { isAdmin } from "../access/index.ts";

export const UniqueVisitors: CollectionConfig = {
  slug: "unique-visitors",
  labels: {
    singular: { de: "Besuch", en: "Visit" },
    plural: { de: "Besuche", en: "Visits" },
  },
  admin: {
    group: { de: "System", en: "System" },
    useAsTitle: "id",
    defaultColumns: ["timestamp"],
    description: "Anonymized unique daily visitor logs.",
  },
  access: {
    read: isAdmin,
    create: () => true, // Allow creation from the tracker API
    update: isAdmin,
    delete: isAdmin,
  },
  fields: [
    {
      name: "sessionId",
      type: "text",
      required: true,
      index: true,
    },
    {
      name: "timestamp",
      type: "date",
      required: true,
      index: true,
      hooks: {
        beforeChange: [({ value }) => value || new Date().toISOString()],
      },
    },
  ],
};
