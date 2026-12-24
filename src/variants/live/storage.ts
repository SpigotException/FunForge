import "server-only";

import { AwsClient } from "aws4fetch";

import { env } from "~/env";

/** R2 is free up to 10 GB */
export const STORAGE_LIMIT = 9_900_000_000;

const LINK_WINDOW_MS = 30 * 60 * 1000;

let cached: { client: AwsClient; base: string } | undefined;

function r2() {
  if (cached) return cached;
  const { R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = env;
  if (!R2_ENDPOINT || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) {
    throw new Error("R2 is not configured, see .env.example");
  }
  cached = {
    base: R2_ENDPOINT.replace(/\/+$/, ""),
    client: new AwsClient({
      accessKeyId: R2_ACCESS_KEY_ID,
      secretAccessKey: R2_SECRET_ACCESS_KEY,
      service: "s3",
      region: "auto",
    }),
  };
  return cached;
}

async function request(
  path: string,
  init: {
    method?: string;
    headers?: Record<string, string>;
    body?: ArrayBuffer;
  } = {},
) {
  const { client, base } = r2();
  const signed = await client.sign(`${base}${path}`, init);
  const send = () =>
    // Not client.fetch: it streams the body, but R2 needs a Content-Length
    fetch(signed.url, {
      ...init,
      headers: signed.headers,
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
  let response = await send();
  if (response.status === 429 || response.status >= 500) {
    await response.body?.cancel();
    await new Promise((resolve) => setTimeout(resolve, 500));
    response = await send();
  }
  if (!response.ok && response.status !== 404) {
    const code = /<Code>([^<]*)/.exec(await response.text())?.[1];
    throw new Error(`R2 answered ${response.status} ${code ?? ""}`.trim());
  }
  return response;
}

export async function putObject(
  key: string,
  body: ArrayBuffer,
  contentType: string,
) {
  const response = await request(`/${key}`, {
    method: "PUT",
    body,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
  if (!response.ok) throw new Error("The R2 bucket does not exist");
}

export async function deleteObjects(keys: string[]) {
  const queue = [...keys];
  const worker = async () => {
    for (let key = queue.pop(); key; key = queue.pop()) {
      await request(`/${key}`, { method: "DELETE" });
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
}

/**
 * Read link to a private object. The signing time is rounded, so the link
 * stays the same for half an hour and the browser can cache the image. It works
 * for 30 to 60 minutes, so pages load new links in time (see query-client.ts).
 */
export async function signedUrl(key: string) {
  const { client, base } = r2();
  const signedAt = new Date(
    Math.floor(Date.now() / LINK_WINDOW_MS) * LINK_WINDOW_MS,
  );
  const signed = await client.sign(
    `${base}/${key}?X-Amz-Expires=${(2 * LINK_WINDOW_MS) / 1000}`,
    {
      aws: {
        signQuery: true,
        datetime: signedAt.toISOString().replace(/[:-]|\.\d{3}/g, ""),
      },
    },
  );
  return signed.url;
}
