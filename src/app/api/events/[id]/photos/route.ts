import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getCurrentUser } from "~/server/auth";
import { addPhoto } from "~/server/events";
import {
  fail,
  failWith,
  imageFile,
  readForm,
  readImage,
} from "~/server/upload";

const MAX_FULL = 8_000_000;
const MAX_THUMB = 1_000_000;

const upload = z.object({
  full: imageFile(MAX_FULL),
  thumb: imageFile(MAX_THUMB),
  width: z.coerce.number().int().min(1).max(10_000),
  height: z.coerce.number().int().min(1).max(10_000),
  onPage: z.enum(["true", "false"]).transform((value) => value === "true"),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser(request.headers);
  if (!user) return fail(401);
  const form = await readForm(request, upload, MAX_FULL + MAX_THUMB);
  if ("response" in form) return form.response;

  const { id } = await params;
  const { full, thumb, ...rest } = form.data;
  try {
    const photo = await addPhoto(
      id,
      {
        ...rest,
        full: await readImage(full),
        thumb: await readImage(thumb),
      },
      user,
    );
    return NextResponse.json(photo);
  } catch (error) {
    return failWith(error);
  }
}
