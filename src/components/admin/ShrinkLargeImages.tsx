"use client";

import { Button, toast, useTranslation } from "@payloadcms/ui";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import { isTooLarge, MAX_IMAGE_MB } from "@/lib/upload-limit";
import { shrinkImage } from "./shrink-image";

type Question = { files: File[]; pass: (files: File[]) => void };

const TEXT = {
  de: {
    one: (name: string, mb: string) =>
      `„${name}“ hat ${mb} MB. Erlaubt sind ${MAX_IMAGE_MB} MB. Soll es automatisch verkleinert werden?`,
    many: (large: number, all: number) =>
      `${large} von ${all} Bildern sind größer als ${MAX_IMAGE_MB} MB. Sollen sie automatisch verkleinert werden?`,
    note: "Auf der Website sieht man keinen Unterschied. Deine Originaldatei bleibt unverändert.",
    title: "Bild ist zu groß",
    titleMany: "Bilder sind zu groß",
    yes: "Verkleinern",
    working: "Wird verkleinert …",
    no: "Abbrechen",
    skip: "Zu große weglassen",
    failed: (name: string) =>
      `„${name}“ lässt sich hier nicht verkleinern. Bitte als kleineres JPEG exportieren.`,
  },
  en: {
    one: (name: string, mb: string) =>
      `“${name}” is ${mb} MB. The limit is ${MAX_IMAGE_MB} MB. Shrink it automatically?`,
    many: (large: number, all: number) =>
      `${large} of ${all} images are larger than ${MAX_IMAGE_MB} MB. Shrink them automatically?`,
    note: "You will not see a difference on the website. Your original file stays as it is.",
    title: "Image is too large",
    titleMany: "Images are too large",
    yes: "Shrink",
    working: "Shrinking …",
    no: "Cancel",
    skip: "Leave out large ones",
    failed: (name: string) =>
      `“${name}” cannot be shrunk here. Please export it as a smaller JPEG.`,
  },
};

function toTransfer(files: File[]) {
  const transfer = new DataTransfer();
  for (const file of files) transfer.items.add(file);
  return transfer;
}

/**
 * Offers to shrink images above the upload limit, wherever the CMS takes a file.
 *
 * Payload has no hook between choosing a file and using it, and takes files in four places (the
 * media page, its drawer, bulk upload, pasting). All of them listen for the same three browser
 * events, so this holds back the event, asks, and sends it on with the smaller files. If a
 * Payload update changes that, the server still refuses the large file with a clear message.
 */
export function ShrinkLargeImages({ children }: { children?: ReactNode }) {
  const [question, setQuestion] = useState<Question | null>(null);
  const [working, setWorking] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const { i18n } = useTranslation();
  const text = i18n.language === "de" ? TEXT.de : TEXT.en;

  useEffect(() => {
    const own = new WeakSet<Event>();
    const send = (target: Element, event: Event) => {
      own.add(event);
      target.dispatchEvent(event);
    };

    const hold = (event: Event, list: FileList | undefined, pass: Question["pass"]) => {
      const files = [...(list ?? [])];
      if (!files.some(isTooLarge)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      setQuestion({ files, pass });
    };

    const onChange = (event: Event) => {
      const input = event.target;
      if (own.has(event) || !(input instanceof HTMLInputElement) || input.type !== "file") return;
      hold(event, input.files ?? undefined, (files) => {
        input.files = toTransfer(files).files;
        // Without files this only clears the field, so the same image can be chosen again.
        if (files.length > 0) send(input, new Event("change", { bubbles: true }));
      });
    };

    const zoneOf = (event: Event) =>
      !own.has(event) && event.target instanceof Element ? event.target.closest(".dropzone") : null;

    const onDrop = (event: DragEvent) => {
      const zone = zoneOf(event);
      if (!zone) return;
      hold(event, event.dataTransfer?.files, (files) => {
        send(zone, new DragEvent("dragleave")); // takes the highlight off the drop area
        if (files.length > 0) {
          send(zone, new DragEvent("drop", { dataTransfer: toTransfer(files), cancelable: true }));
        }
      });
    };

    const onPaste = (event: ClipboardEvent) => {
      const zone = zoneOf(event);
      if (!zone) return;
      hold(event, event.clipboardData?.files, (files) => {
        if (files.length > 0) {
          send(
            zone,
            new ClipboardEvent("paste", { clipboardData: toTransfer(files), cancelable: true }),
          );
        }
      });
    };

    // Capture on window: before Payload's own listeners.
    window.addEventListener("change", onChange, true);
    window.addEventListener("drop", onDrop, true);
    window.addEventListener("paste", onPaste, true);
    return () => {
      window.removeEventListener("change", onChange, true);
      window.removeEventListener("drop", onDrop, true);
      window.removeEventListener("paste", onPaste, true);
    };
  }, []);

  useEffect(() => {
    if (question && !dialog.current?.open) dialog.current?.showModal();
  }, [question]);

  function finish(files: File[]) {
    dialog.current?.close();
    setWorking(false);
    setQuestion(null);
    question?.pass(files);
  }

  async function shrink() {
    if (!question) return;
    setWorking(true);
    const ready: File[] = [];
    // One after the other: a decoded photo takes a few hundred megabytes.
    for (const file of question.files) {
      if (!isTooLarge(file)) {
        ready.push(file);
        continue;
      }
      try {
        ready.push(await shrinkImage(file));
      } catch {
        toast.error(text.failed(file.name));
      }
    }
    finish(ready);
  }

  const large = question?.files.filter(isTooLarge) ?? [];
  const small = question?.files.filter((file) => !isTooLarge(file)) ?? [];
  const single = question?.files.length === 1;

  return (
    <>
      {children}
      {/* A native dialog is always on top, also above Payload's own drawers. */}
      <dialog
        ref={dialog}
        className="shrink-dialog"
        aria-labelledby="shrink-title"
        onCancel={(event) => {
          event.preventDefault();
          if (!working) finish(small);
        }}
      >
        {question && (
          <>
            <h2 id="shrink-title">{large.length === 1 ? text.title : text.titleMany}</h2>
            <p>
              {single
                ? text.one(large[0].name, (large[0].size / 1_000_000).toFixed(1))
                : text.many(large.length, question.files.length)}
            </p>
            <p>{text.note}</p>
            <div className="shrink-dialog-buttons">
              <Button
                type="button"
                buttonStyle="secondary"
                disabled={working}
                onClick={() => finish(small)}
              >
                {small.length > 0 ? text.skip : text.no}
              </Button>
              <Button type="button" disabled={working} onClick={shrink}>
                {working ? text.working : text.yes}
              </Button>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
