import "server-only";

import { NextResponse } from "next/server";
import { z } from "zod";

import { NotFoundError, type PhotoUpload, StorageFullError } from "./events";

/** An image that the device has already compressed */
export const imageFile = (maxBytes: number) =>
  z
    .instanceof(Blob)
    .refine((blob) => blob.size > 0 && blob.size <= maxBytes)
    .refine((blob) => ["image/webp", "image/jpeg"].includes(blob.type));

export const readImage = async (blob: Blob) => ({
  data: await blob.arrayBuffer(),
  type: blob.type,
});

const MAX_FULL = 8_000_000;
const MAX_THUMB = 1_000_000;
export const MAX_PHOTO_FORM = MAX_FULL + MAX_THUMB;

export const photoForm = z.object({
  full: imageFile(MAX_FULL),
  thumb: imageFile(MAX_THUMB),
  width: z.coerce.number().int().min(1).max(10_000),
  height: z.coerce.number().int().min(1).max(10_000),
});

export const readPhoto = async ({
  full,
  thumb,
  width,
  height,
}: z.output<typeof photoForm>): Promise<PhotoUpload> => ({
  width,
  height,
  full: await readImage(full),
  thumb: await readImage(thumb),
});

export const fail = (status: number) => new NextResponse(null, { status });

export function failWith(error: unknown) {
  if (error instanceof NotFoundError) return fail(404);
  if (error instanceof StorageFullError) return fail(507);
  console.error("Upload failed:", error);
  return fail(502);
}

/** Reads a form that is at most this big, or answers with a status code. */
export async function readForm<T extends z.ZodTypeAny>(
  request: Request,
  schema: T,
  maxBytes: number,
): Promise<{ data: z.output<T> } | { response: NextResponse }> {
  const length = Number(request.headers.get("content-length"));
  if (!length || length > maxBytes + 10_000) return { response: fail(413) };
  const form = await request.formData().catch(() => null);
  const body = schema.safeParse(form && Object.fromEntries(form));
  return body.success
    ? { data: body.data as z.output<T> }
    : { response: fail(400) };
}
