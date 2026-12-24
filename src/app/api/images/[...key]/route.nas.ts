import { fail } from "~/server/upload";
import { getCurrentUser } from "~/variants/nas/auth";
import { readObject } from "~/variants/nas/storage";

/** Images from the disk of the NAS. The live site loads them from R2. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ key: string[] }> },
) {
  if (!(await getCurrentUser(request.headers))) return fail(401);
  const image = await readObject((await params).key.join("/"));
  if (!image) return fail(404);
  return new Response(new Uint8Array(image.data), {
    headers: {
      "Content-Type": image.type,
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
