/** The largest image the CMS accepts, in megabytes. Server, editors' hints and the browser agree. */
export const MAX_IMAGE_MB = 25;
export const MAX_IMAGE_BYTES = MAX_IMAGE_MB * 1_000_000;

/**
 * Longest side of an image shrunk in the browser. More than twice what the website ever shows,
 * and 4096 x 4096 is the largest canvas an iPhone can draw.
 */
export const SHRUNK_EDGE = 4096;

export const isTooLarge = (file: { size: number; type: string }) =>
  file.type.startsWith("image/") && file.size >= MAX_IMAGE_BYTES;

/** Same proportions, longest side at most `SHRUNK_EDGE`. Never enlarges. */
export function shrunkSize(width: number, height: number) {
  const scale = Math.min(1, SHRUNK_EDGE / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** The file name with the ending that fits the new format. */
export const renamed = (name: string, type: string) =>
  `${name.replace(/\.[^.]*$/, "") || "image"}.${EXTENSIONS[type] ?? "jpg"}`;
