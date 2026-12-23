import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

import { env } from "~/env";

export const SESSION_COOKIE = "funforge-session";

/** The storage settings are there, see .env.example */
export const isConfigured = () =>
  !!(env.R2_ENDPOINT && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY);

const digest = (value: string) =>
  createHmac("sha256", "funforge").update(value).digest();

export const isPassword = (value: string) =>
  !!env.SITE_PASSWORD &&
  timingSafeEqual(digest(value), digest(env.SITE_PASSWORD));

/** Changes with the password or the R2 key, which signs everyone out */
export const sessionToken = () =>
  createHmac("sha256", `${env.SITE_PASSWORD}:${env.R2_SECRET_ACCESS_KEY}`)
    .update("session")
    .digest("hex");

export function isSignedIn(headers: Headers) {
  if (!isConfigured()) return false;
  // Without a password the site is open to everyone
  if (!env.SITE_PASSWORD) return true;
  const value = headers
    .get("cookie")
    ?.split(/;\s*/)
    .find((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`))
    ?.slice(SESSION_COOKIE.length + 1);
  return !!value && timingSafeEqual(digest(value), digest(sessionToken()));
}
