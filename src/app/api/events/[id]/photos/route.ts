import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getCurrentUser } from "~/server/auth";
import { addPhoto, NotFoundError, StorageFullError } from "~/server/events";

const MAX_FULL = 8_000_000;
const MAX_THUMB = 1_000_000;

const image = (maxBytes: number) =>
  z
    .instanceof(Blob)
    .refine((blob) => blob.size > 0 && blob.size <= maxBytes)
    .refine((blob) => ["image/webp", "image/jpeg"].includes(blob.type));

const upload = z.object({
  full: image(MAX_FULL),
  thumb: image(MAX_THUMB),
  width: z.coerce.number().int().min(1).max(10_000),
  height: z.coerce.number().int().min(1).max(10_000),
});

const fail = (status: number) => new NextResponse(null, { status });

/** Takes an image that the device has already compressed. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser(request.headers);
  if (!user) return fail(401);

  const length = Number(request.headers.get("content-length"));
  if (!length || length > MAX_FULL + MAX_THUMB + 10_000) return fail(413);

  const { id } = await params;
  const form = await request.formData().catch(() => null);
  const body = upload.safeParse(form && Object.fromEntries(form));
  if (!body.success) return fail(400);

  try {
    const { full, thumb, width, height } = body.data;
    const photo = await addPhoto(
      id,
      {
        width,
        height,
        full: { data: await full.arrayBuffer(), type: full.type },
        thumb: { data: await thumb.arrayBuffer(), type: thumb.type },
      },
      user,
    );
    return NextResponse.json(photo);
  } catch (error) {
    if (error instanceof NotFoundError) return fail(404);
    if (error instanceof StorageFullError) return fail(507);
    console.error("Upload failed:", error);
    return fail(502);
  }
}
