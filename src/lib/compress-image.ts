const MAX_EDGE = 2048;
const THUMB_EDGE = 480;

export type CompressedImage = {
  full: Blob;
  thumb: Blob;
  width: number;
  height: number;
};

/**
 * Shrinks an image on the device. Drawing to a canvas also applies the EXIF
 * rotation and drops all metadata, including the GPS position.
 */
export async function compressImage(file: File): Promise<CompressedImage> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();

    const { naturalWidth, naturalHeight } = image;
    const scale = Math.min(1, MAX_EDGE / Math.max(naturalWidth, naturalHeight));
    const width = Math.max(1, Math.round(naturalWidth * scale));
    const height = Math.max(1, Math.round(naturalHeight * scale));
    const full = await render(width, height, 0.82, (context) =>
      context.drawImage(image, 0, 0, width, height),
    );

    const crop = Math.min(naturalWidth, naturalHeight);
    const edge = Math.min(THUMB_EDGE, crop);
    const thumb = await render(edge, edge, 0.75, (context) =>
      context.drawImage(
        image,
        (naturalWidth - crop) / 2,
        (naturalHeight - crop) / 2,
        crop,
        crop,
        0,
        0,
        edge,
        edge,
      ),
    );

    return { full, thumb, width, height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function render(
  width: number,
  height: number,
  quality: number,
  draw: (context: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is not available");
  context.imageSmoothingQuality = "high";
  draw(context);

  try {
    // Safari cannot encode WebP and silently returns a PNG instead
    const webp = await toBlob(canvas, "image/webp", quality);
    if (webp.type === "image/webp") return webp;

    // JPEG has no transparency, so put white behind the image
    context.globalCompositeOperation = "destination-over";
    context.fillStyle = "#fff";
    context.fillRect(0, 0, width, height);
    return await toBlob(canvas, "image/jpeg", quality);
  } finally {
    // Frees the canvas memory right away, which matters on iOS
    canvas.width = canvas.height = 0;
  }
}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("Could not encode image")),
      type,
      quality,
    ),
  );
