import "server-only";

import { randomUUID } from "node:crypto";

import { eq } from "drizzle-orm";

import { env } from "~/env";
import { db } from "~/server/db";
import { user } from "~/server/db/schema";
import { personCode } from "~/server/people";
import type { CurrentUser } from "~/variants/live/auth";

export type { CurrentUser };

export const isConfigured = () => !!env.DATABASE_URL;

/** Finds the shared profile, since the id differs between installations */
const EMAIL = "familie@heimnetz.invalid";
const NAME = "Familie";

const PRIVATE_IP =
  /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)[\d.]+$/;
const LOCAL_NAME = /^[a-z\d-]+(\.(local|lan|home|fritz\.box|home\.arpa))?$/i;

/**
 * There is no sign-in, so only addresses of the home network are answered. A
 * public address or a foreign domain that points to the NAS gets nothing.
 */
function isHomeNetwork(headers: Headers) {
  const host = headers.get("host")?.replace(/:\d+$/, "") ?? "";
  return PRIVATE_IP.test(host) || LOCAL_NAME.test(host);
}

/** Everybody in the home network is the same user, who may do everything. */
export async function getCurrentUser(
  headers: Headers,
): Promise<CurrentUser | null> {
  if (!isConfigured() || !isHomeNetwork(headers)) return null;
  const find = () =>
    db().select({ id: user.id }).from(user).where(eq(user.email, EMAIL));
  let [row] = await find();
  if (!row) {
    await db()
      .insert(user)
      .values({ id: randomUUID(), name: NAME, email: EMAIL })
      .onConflictDoNothing();
    [row] = await find();
  }
  if (!row) return null;
  return {
    id: row.id,
    name: NAME,
    email: EMAIL,
    isAdmin: true,
    code: personCode(row.id),
    avatarUrl: null,
  };
}
