import { MAX_IMAGE_BYTES, renamed, shrunkSize } from "@/lib/upload-limit";

const QUALITIES = [0.9, 0.8, 0.65];

function draw(bitmap: ImageBitmap, width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No canvas available");
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, width, height);
  return { canvas, context };
}

/** JPEG has no transparency, so a cut-out logo must not become one. A small copy is enough. */
function hasTransparency(bitmap: ImageBitmap) {
  const { context } = draw(bitmap, 256, 256);
  const { data } = context.getImageData(0, 0, 256, 256);
  for (let i = 3; i < data.length; i += 4) if (data[i] < 250) return true;
  return false;
}

/**
 * Makes an image small enough for the CMS, in the browser, so the large original is never sent.
 * Location and camera data are lost on the way, which is fine for a public website.
 * Throws if the browser cannot read the format (TIFF, often HEIC) or the result is still too big.
 */
export async function shrinkImage(file: File): Promise<File> {
  // Only the first frame of an animation would survive.
  if (file.type === "image/gif") throw new Error("Animated images cannot be shrunk");
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const { width, height } = shrunkSize(bitmap.width, bitmap.height);
    const type =
      file.type !== "image/jpeg" && hasTransparency(bitmap) ? "image/webp" : "image/jpeg";
    const { canvas } = draw(bitmap, width, height);
    for (const quality of QUALITIES) {
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, type, quality));
      // Safari answers with a PNG when asked for WebP, hence `blob.type`.
      if (blob && blob.size < MAX_IMAGE_BYTES) {
        return new File([blob], renamed(file.name, blob.type), { type: blob.type });
      }
    }
  } finally {
    bitmap.close();
  }
  throw new Error("Still too large");
}
