import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getCurrentUser } from "~/variant/auth";
import { addPhoto } from "~/server/events";
import {
  fail,
  failWith,
  MAX_PHOTO_FORM,
  photoForm,
  readForm,
  readPhoto,
} from "~/server/upload";

const upload = photoForm.extend({
  onPage: z.enum(["true", "false"]).transform((value) => value === "true"),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser(request.headers);
  if (!user) return fail(401);
  const form = await readForm(request, upload, MAX_PHOTO_FORM);
  if ("response" in form) return form.response;

  const { id } = await params;
  try {
    return NextResponse.json(
      await addPhoto(id, await readPhoto(form.data), form.data.onPage, user),
    );
  } catch (error) {
    return failWith(error);
  }
}
