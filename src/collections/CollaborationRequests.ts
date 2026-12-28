import type { CollectionConfig } from "payload";
import { isAdminOrEditor } from "../access/index.ts";
import { sendCollaborationNotification } from "../lib/email.ts";

export const CollaborationRequests: CollectionConfig = {
  slug: "collaboration-requests",
  labels: {
    singular: { de: "Anfrage", en: "Request" },
    plural: { de: "Anfragen", en: "Requests" },
  },
  admin: {
    group: { de: "Inhalte", en: "Content" },
    useAsTitle: "name",
    defaultColumns: ["name", "type", "status", "submittedAt"],
    description:
      "Inbound enquiries from the /connect form. Read-only in CMS — no public GET endpoint.",
  },
  // Write-only from public API: anyone can create, only admins and editors can read/update/delete
  access: {
    create: () => true,
    read: isAdminOrEditor,
    update: isAdminOrEditor,
    delete: isAdminOrEditor,
  },
  hooks: {
    afterChange: [
      async ({ doc, operation }) => {
        // Only notify on new submissions — an admin editing the status of an existing
        // enquiry shouldn't re-send the alert.
        if (operation !== "create") return;

        // Safe to await: sendCollaborationNotification never throws, so a mail failure
        // can't fail the write that already succeeded. See the note in src/lib/email.ts.
        await sendCollaborationNotification(doc);
      },
    ],
  },
  fields: [
    {
      name: "name",
      type: "text",
      required: true,
      label: "Name",
    },
    {
      name: "email",
      type: "email",
      required: true,
      label: "Email",
    },
    {
      name: "type",
      type: "select",
      required: true,
      label: "Enquiry Type",
      options: [
        { label: "Collaboration", value: "collaboration" },
        { label: "Music / Label", value: "music-label" },
        { label: "Booking", value: "booking" },
        { label: "Support", value: "support" },
        { label: "Other", value: "other" },
      ],
    },
    {
      name: "message",
      type: "textarea",
      required: true,
      label: "Message",
    },
    {
      name: "submittedAt",
      type: "date",
      label: "Submitted At",
      admin: {
        position: "sidebar",
        readOnly: true,
        date: { pickerAppearance: "dayAndTime" },
      },
      hooks: {
        beforeChange: [
          ({ operation, value }) => {
            if (operation === "create") return new Date().toISOString();
            return value;
          },
        ],
      },
    },
    {
      name: "status",
      type: "select",
      required: true,
      defaultValue: "new",
      label: "Status",
      admin: { position: "sidebar" },
      options: [
        { label: "New", value: "new" },
        { label: "In Review", value: "in-review" },
        { label: "Responded", value: "responded" },
        { label: "Archived", value: "archived" },
      ],
    },
  ],
};
