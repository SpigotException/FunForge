import { type NextRequest, NextResponse } from "next/server";

import { addGuestPhoto, findSharedEvent } from "~/server/share";
import {
  failWith,
  MAX_PHOTO_FORM,
  photoForm,
  readForm,
  readPhoto,
} from "~/server/upload";

/** Uploads through a shared link, without an account */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  try {
    // Before the images are read
    await findSharedEvent(token);
    const form = await readForm(request, photoForm, MAX_PHOTO_FORM);
    if ("response" in form) return form.response;
    return NextResponse.json(
      await addGuestPhoto(token, await readPhoto(form.data)),
    );
  } catch (error) {
    return failWith(error);
  }
}
