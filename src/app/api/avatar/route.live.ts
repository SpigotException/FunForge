import { type NextRequest } from "next/server";
import { z } from "zod";

import { getCurrentUser } from "~/variant/auth";
import { setAvatar } from "~/server/people";
import {
  fail,
  failWith,
  imageFile,
  readForm,
  readImage,
} from "~/server/upload";

const MAX_AVATAR = 1_000_000;
const upload = z.object({ image: imageFile(MAX_AVATAR) });

/** Sets the profile picture of the signed-in user. */
export async function POST(request: NextRequest) {
  const user = await getCurrentUser(request.headers);
  if (!user) return fail(401);
  const form = await readForm(request, upload, MAX_AVATAR);
  if ("response" in form) return form.response;
  try {
    await setAvatar(await readImage(form.data.image), user);
    return fail(204);
  } catch (error) {
    return failWith(error);
  }
}
