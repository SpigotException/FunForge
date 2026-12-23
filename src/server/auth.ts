import "server-only";

import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin } from "better-auth/plugins/admin";

import { env } from "~/env";
import { MIN_PASSWORD_LENGTH } from "~/lib/types";
import { db } from "./db";
import * as schema from "./db/schema";

const createAuth = () =>
  betterAuth({
    appName: "FunForge",
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db(), { provider: "pg", schema }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: MIN_PASSWORD_LENGTH,
    },
    session: { expiresIn: 60 * 60 * 24 * 60 },
    plugins: [admin()],
    // Nobody should be able to act in another person's name
    disabledPaths: ["/admin/impersonate-user"],
    telemetry: { enabled: false },
  });

let auth: ReturnType<typeof createAuth> | undefined;

/** Created on first use, since the image is built without settings. */
export const getAuth = () => (auth ??= createAuth());

/** All settings from .env.example are there */
export const isConfigured = () =>
  !!(
    env.DATABASE_URL &&
    env.BETTER_AUTH_SECRET &&
    env.BETTER_AUTH_URL &&
    env.R2_ENDPOINT &&
    env.R2_ACCESS_KEY_ID &&
    env.R2_SECRET_ACCESS_KEY
  );

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  isAdmin: boolean;
};

export async function getCurrentUser(
  headers: Headers,
): Promise<CurrentUser | null> {
  if (!isConfigured()) return null;
  const session = await getAuth().api.getSession({ headers });
  if (!session) return null;
  const { id, name, email, role } = session.user;
  return { id, name, email, isAdmin: role === "admin" };
}
