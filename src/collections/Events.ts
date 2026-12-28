import type { CollectionConfig, TextFieldSingleValidation } from "payload";
import { isAdminOrEditor } from "../access/index.ts";
import { eventStatus } from "../lib/event-status.ts";
import { slugify } from "../lib/slug.ts";

const validateLink: TextFieldSingleValidation = (value, { required, req }) => {
  if (!value) return required ? req.t("validation:required") : true;
  if (/^https?:\/\/\S+$/.test(value)) return true;
  return req.i18n.language === "de"
    ? "Bitte den ganzen Link einfügen, mit https:// am Anfang."
    : "Please paste the full link, starting with https://.";
};

/**
 * The form is written for people who add an event twice a year, not for whoever built it:
 * tabs instead of one long page, and nothing to fill in that the CMS can work out itself.
 * The tabs have no name on purpose. A named tab would nest its fields in the database.
 */
export const Events: CollectionConfig = {
  slug: "events",
  labels: {
    singular: { de: "Event", en: "Event" },
    plural: { de: "Events", en: "Events" },
  },
  admin: {
    group: { de: "Inhalte", en: "Content" },
    useAsTitle: "title",
    defaultColumns: ["title", "date", "city", "status"],
    description: {
      de: "Alle Events von CrimsonC9, vom ersten bis zum nächsten. Name und Datum genügen, der Rest kann später dazukommen.",
      en: "Every CrimsonC9 event, from the first to the next. A name and a date are enough, the rest can follow later.",
    },
  },
  access: {
    read: () => true,
    create: isAdminOrEditor,
    update: isAdminOrEditor,
    delete: isAdminOrEditor,
  },
  defaultSort: "-date",
  fields: [
    {
      type: "tabs",
      tabs: [
        {
          label: { de: "Infos", en: "Info" },
          fields: [
            {
              name: "title",
              type: "text",
              required: true,
              label: { de: "Name des Events", en: "Event name" },
              admin: { placeholder: "Spitfire Vol. 3" },
            },
            {
              name: "date",
              type: "date",
              required: true,
              label: { de: "Datum", en: "Date" },
              admin: {
                date: { pickerAppearance: "dayOnly", displayFormat: "dd.MM.yyyy" },
              },
            },
            {
              type: "row",
              fields: [
                {
                  name: "venue",
                  type: "text",
                  label: { de: "Location", en: "Venue" },
                },
                {
                  name: "city",
                  type: "text",
                  label: { de: "Stadt", en: "City" },
                  admin: { placeholder: "Aachen" },
                },
              ],
            },
            {
              name: "description",
              type: "richText",
              label: { de: "Beschreibung", en: "Description" },
              admin: {
                description: {
                  de: "Was war das für ein Abend? Ein paar Sätze reichen.",
                  en: "What kind of night was it? A few sentences are enough.",
                },
              },
            },
            {
              name: "tags",
              type: "array",
              label: { de: "Schlagwörter", en: "Tags" },
              labels: {
                singular: { de: "Schlagwort", en: "Tag" },
                plural: { de: "Schlagwörter", en: "Tags" },
              },
              fields: [
                {
                  name: "tag",
                  type: "text",
                  required: true,
                  label: { de: "Schlagwort", en: "Tag" },
                  admin: { placeholder: "Outdoor" },
                },
              ],
            },
          ],
        },
        {
          label: { de: "Lineup", en: "Lineup" },
          fields: [
            {
              name: "lineup",
              type: "array",
              label: { de: "Lineup", en: "Lineup" },
              labels: {
                singular: { de: "Act", en: "Act" },
                plural: { de: "Acts", en: "Acts" },
              },
              admin: {
                description: {
                  de: "Ein Eintrag pro Slot, in der Reihenfolge des Abends. Für ein B2B einfach mehrere Namen in denselben Eintrag.",
                  en: "One entry per slot, in the order of the night. For a B2B just put several names into the same entry.",
                },
              },
              fields: [
                {
                  type: "row",
                  fields: [
                    {
                      name: "artists",
                      type: "relationship",
                      relationTo: "artists",
                      hasMany: true,
                      label: { de: "Residents", en: "Residents" },
                    },
                    {
                      // Free text, so two guests playing together are "Name b2b Name".
                      name: "guestName",
                      type: "text",
                      label: { de: "Gast", en: "Guest" },
                      admin: { placeholder: "Name" },
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          label: { de: "Bilder", en: "Images" },
          fields: [
            {
              name: "coverImage",
              type: "upload",
              relationTo: "media",
              label: { de: "Titelbild", en: "Cover image" },
              admin: {
                description: {
                  de: "Flyer oder bestes Foto, am besten im Querformat und mindestens 1920 × 1080 Pixel.",
                  en: "Flyer or best photo, ideally landscape and at least 1920 × 1080 pixels.",
                },
              },
            },
            {
              name: "gallery",
              type: "array",
              label: { de: "Fotos vom Abend", en: "Photos of the night" },
              labels: {
                singular: { de: "Foto", en: "Photo" },
                plural: { de: "Fotos", en: "Photos" },
              },
              fields: [
                {
                  name: "image",
                  type: "upload",
                  relationTo: "media",
                  required: true,
                  label: { de: "Foto", en: "Photo" },
                },
                {
                  name: "caption",
                  type: "text",
                  label: { de: "Bildunterschrift", en: "Caption" },
                },
              ],
            },
          ],
        },
        {
          label: { de: "Links", en: "Links" },
          fields: [
            {
              name: "ticketUrl",
              type: "text",
              validate: validateLink,
              label: { de: "Tickets", en: "Tickets" },
              admin: { placeholder: "https://tickets.crimsonc9.com/…" },
            },
            {
              name: "residentAdvisorUrl",
              type: "text",
              validate: validateLink,
              label: "Resident Advisor",
              admin: { placeholder: "https://ra.co/events/…" },
            },
            {
              name: "aftermovieUrl",
              type: "text",
              validate: validateLink,
              label: { de: "Aftermovie", en: "Aftermovie" },
              admin: { placeholder: "https://www.youtube.com/watch?v=…" },
            },
            {
              name: "instagramRecapUrl",
              type: "text",
              validate: validateLink,
              label: "Insta Recap",
              admin: {
                placeholder: "https://www.instagram.com/reel/…",
                description: {
                  de: "Der Recap-Post oder das Reel zum Abend. Im Archiv steht er als eigener Link beim Event.",
                  en: "The recap post or reel of the night. The archive shows it as its own link on the event.",
                },
              },
            },
            {
              name: "recordings",
              type: "array",
              label: { de: "Mitschnitte", en: "Recordings" },
              labels: {
                singular: { de: "Mitschnitt", en: "Recording" },
                plural: { de: "Mitschnitte", en: "Recordings" },
              },
              fields: [
                {
                  type: "row",
                  fields: [
                    {
                      name: "label",
                      type: "text",
                      required: true,
                      label: { de: "Titel", en: "Title" },
                    },
                    {
                      name: "url",
                      type: "text",
                      required: true,
                      validate: validateLink,
                      label: "Link",
                      admin: { placeholder: "https://soundcloud.com/…" },
                    },
                  ],
                },
              ],
            },
            {
              name: "promoMaterials",
              type: "array",
              label: { de: "Promo-Material", en: "Promo material" },
              labels: {
                singular: { de: "Datei", en: "File" },
                plural: { de: "Dateien", en: "Files" },
              },
              fields: [
                {
                  name: "url",
                  type: "text",
                  required: true,
                  validate: validateLink,
                  label: "Link",
                },
              ],
            },
          ],
        },
      ],
    },

    // ── Sidebar ───────────────────────────────────────────────────────────────
    {
      name: "status",
      type: "select",
      required: true,
      defaultValue: "upcoming",
      label: "Status",
      options: [
        { label: { de: "Kommend", en: "Upcoming" }, value: "upcoming" },
        { label: { de: "Vergangen", en: "Past" }, value: "past" },
        { label: { de: "Abgesagt", en: "Cancelled" }, value: "cancelled" },
        { label: { de: "Entwurf", en: "Draft" }, value: "draft" },
      ],
      admin: {
        position: "sidebar",
        description: {
          de: "Kommend und Vergangen setzt das CMS selbst nach dem Datum. Nur ändern, wenn das Event abgesagt oder noch ein Entwurf ist.",
          en: "The CMS sets Upcoming and Past from the date. Only change this if the event is cancelled or still a draft.",
        },
      },
      hooks: {
        beforeChange: [
          ({ value, data, originalDoc }) => eventStatus(value, data?.date ?? originalDoc?.date),
        ],
        // The stored value is only right on the day it was saved, so reading works it out again.
        // Queries still compare the stored one: to list what is coming up, filter by date.
        afterRead: [({ value, data }) => eventStatus(value, data?.date)],
      },
    },
    {
      name: "slug",
      type: "text",
      unique: true,
      label: { de: "Web-Adresse", en: "Web address" },
      admin: {
        position: "sidebar",
        description: {
          de: "Leer lassen, sie entsteht aus dem Namen. Später nicht mehr ändern, sonst gehen geteilte Links kaputt.",
          en: "Leave empty, it is made from the name. Do not change it later, or shared links break.",
        },
      },
      hooks: {
        beforeValidate: [
          async ({ value, data, originalDoc, req }) => {
            if (value) return slugify(value);
            if (originalDoc?.slug && value === undefined) return value;

            const slug = slugify(data?.title ?? originalDoc?.title ?? "");
            const taken = await req.payload.count({
              collection: "events",
              where: { slug: { equals: slug }, id: { not_equals: originalDoc?.id ?? 0 } },
              req,
            });
            // Event names repeat, dates do not.
            const day = String(data?.date ?? originalDoc?.date ?? "").slice(0, 10);
            return taken.totalDocs > 0 ? `${slug}-${day}` : slug;
          },
        ],
      },
    },
    {
      // Nothing reads this yet. Hidden rather than removed, so no data is lost.
      name: "publishedAt",
      type: "date",
      admin: { hidden: true },
    },
  ],
};
