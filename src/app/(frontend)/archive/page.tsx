import type { Metadata } from "next";
import { Suspense } from "react";

import { ArchiveView } from "@/components/archive/ArchiveView";
import { getArchiveEvents } from "@/lib/archive-events";
import "./archive.css";

const description =
  "Every CrimsonC9 event since the very first one: dates, venues, lineups, photos and recordings.";

export const metadata: Metadata = {
  title: "The Archive — CrimsonC9",
  description,
  openGraph: {
    title: "The Archive — CrimsonC9",
    description,
    type: "website",
    siteName: "CrimsonC9",
  },
};

async function Events() {
  return (
    <ArchiveView events={await getArchiveEvents()}>
      <Intro />
    </ArchiveView>
  );
}

function Intro() {
  return (
    <header className="archive-intro">
      <h1>The Archive</h1>
      <p>
        From secret outdoor raves, local DJ showcases in our resident&rsquo;s garden to beautiful
        venues and clubs around Germany. Since day one we&rsquo;ve been hooked by the feeling and
        love for bringing people together to dance, connect and create shared memories that last.
      </p>
      <p>
        Every event along the way of this incredible journey is listed here for you to discover the
        living history of the dragon.
      </p>
    </header>
  );
}

/** The heading is there at once; the events follow as soon as the database has answered. */
export default function ArchivePage() {
  return (
    <Suspense
      fallback={
        <div className="archive">
          <Intro />
        </div>
      }
    >
      <Events />
    </Suspense>
  );
}
