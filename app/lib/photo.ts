/**
 * A photo picked for a day, made small enough to keep: at most 1280 px on its long side,
 * a JPEG under about 700 KB (as a data URL). Phones' HEIC pictures arrive as JPEG already,
 * and the browser turns them upright from their EXIF orientation as it decodes them.
 */
const LONG_SIDE = 1280;
const MAX_CHARS = 700_000;

export async function shrinkPhoto(file: File): Promise<string> {
  const img = await createImageBitmap(file, { imageOrientation: "from-image" });
  let side = LONG_SIDE;
  try {
    for (;;) {
      const k = Math.min(1, side / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * k));
      const h = Math.max(1, Math.round(img.height * k));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#fff"; // see-through PNGs get a white background, not black
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      for (const q of [0.82, 0.7, 0.58]) {
        const url = canvas.toDataURL("image/jpeg", q);
        if (url.length <= MAX_CHARS) return url;
      }
      if (side <= 480) return canvas.toDataURL("image/jpeg", 0.5);
      side = Math.round(side * 0.75);
    }
  } finally {
    img.close();
  }
}
