import { payloadTheme } from "payload-theme";

/**
 * The look of the CMS. The accent repeats --brand-crimson from globals.css: the theme works out
 * its shades on the server and only takes a hex, so it cannot read the variable.
 *
 * `font` and `avatar` stay on values that load nothing from outside. "inter" and "geist" would
 * fetch Google Fonts, "gravatar" would send a hash of each editor's email address.
 * The customizer is off because it offers those fonts again, and one look is easier to explain.
 */
export const adminTheme = payloadTheme({
  accent: "#b22425",
  font: "system",
  avatar: "initials",
  customizer: false,
  logo: "/crimson-logo.webp",
  logoHeight: 36,
  login: { heading: "CrimsonC9", tagline: "Change Through Music" },
  nav: {
    dockedMinWidth: 1100,
    icons: {
      events: "calendar-days",
      artists: "disc-3",
      releases: "music",
      posts: "newspaper",
      media: "image",
      "collaboration-requests": "mail",
      users: "users",
      "unique-visitors": "chart-line",
      "site-settings": "settings",
      "social-links": "share-2",
      "homepage-featured": "house",
    },
  },
});
