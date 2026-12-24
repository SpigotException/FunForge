import "server-only";

import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import { env } from "~/env";

/** Only the disks of the NAS are the limit */
export const STORAGE_LIMIT = Infinity;

const KEY = /^(photos|thumbs|avatars)\/[\w-]+\/[\w-]+$/;

function pathOf(key: string) {
  if (!KEY.test(key)) throw new Error("Invalid image key");
  return join(env.IMAGES_DIR, key);
}

export async function putObject(
  key: string,
  body: ArrayBuffer,
  _contentType: string,
) {
  const path = pathOf(key);
  await mkdir(dirname(path), { recursive: true });
  // A power cut must not leave half an image under the final name
  await writeFile(`${path}.tmp`, new Uint8Array(body), { flush: true });
  await rename(`${path}.tmp`, path);
}

export async function deleteObjects(keys: string[]) {
  for (const key of keys) {
    const path = pathOf(key);
    await rm(path, { force: true });
    await rm(`${path}.tmp`, { force: true });
  }
}

/** Not signed: src/app/api/images only answers in the home network. */
export const signedUrl = async (key: string) => `/api/images/${key}`;

/** The image, or null if there is none */
export async function readObject(key: string) {
  if (!KEY.test(key)) return null;
  try {
    const data = await readFile(pathOf(key));
    // Uploads are either JPEG or WebP, see imageFile
    const isJpeg = data[0] === 0xff && data[1] === 0xd8;
    return { data, type: isJpeg ? "image/jpeg" : "image/webp" };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}
