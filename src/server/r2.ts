import "server-only";

import { AwsClient } from "aws4fetch";

import { env } from "~/env";

const LINK_WINDOW_MS = 12 * 60 * 60 * 1000;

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
    body?: ArrayBuffer | string;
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

export async function getJson<T>(key: string) {
  const response = await request(`/${key}`);
  if (response.status === 404) {
    await response.body?.cancel();
    return null;
  }
  return (await response.json()) as T;
}

export async function putObject(
  key: string,
  body: ArrayBuffer | string,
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

/** Lists in key order. All keys are made by us and need no XML unescaping. */
export async function listObjects(prefix: string) {
  const objects: { key: string; size: number }[] = [];
  let token: string | undefined;
  do {
    const query = new URLSearchParams({ "list-type": "2", prefix });
    if (token) query.set("continuation-token", token);
    const response = await request(`?${query}`);
    if (!response.ok) throw new Error("The R2 bucket does not exist");
    const xml = await response.text();
    for (const [, entry = ""] of xml.matchAll(
      /<Contents>(.*?)<\/Contents>/gs,
    )) {
      objects.push({
        key: /<Key>([^<]*)/.exec(entry)?.[1] ?? "",
        size: Number(/<Size>(\d+)/.exec(entry)?.[1] ?? 0),
      });
    }
    token = /<NextContinuationToken>([^<]*)/
      .exec(xml)?.[1]
      ?.replaceAll("&amp;", "&");
  } while (token);
  return objects;
}

/**
 * Read link to a private object. The signing time is rounded, so the link
 * stays the same for 12 hours and the browser can cache the image.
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
