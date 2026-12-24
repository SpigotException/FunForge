import "server-only";

import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin } from "better-auth/plugins/admin";
import { genericOAuth } from "better-auth/plugins/generic-oauth";

import { env } from "~/env";
import { db } from "~/server/db";
import * as schema from "~/server/db/schema";
import { avatarUrl, deleteAvatarFile, personCode } from "~/server/people";

const createAuth = () =>
  betterAuth({
    appName: "FunForge",
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db(), { provider: "pg", schema }),
    user: {
      additionalFields: {
        // Only the server sets it, see setAvatar
        avatar: { type: "string", required: false, input: false },
      },
    },
    databaseHooks: {
      user: {
        delete: {
          after: async ({ id, avatar }) => {
            if (typeof avatar === "string") await deleteAvatarFile(id, avatar);
          },
        },
      },
    },
    session: { expiresIn: 60 * 60 * 24 * 60 },
    plugins: [
      admin(),
      genericOAuth({
        config: [
          {
            providerId: "zitadel",
            discoveryUrl: `${env.ZITADEL_ISSUER?.replace(/\/$/, "")}/.well-known/openid-configuration`,
            clientId: env.ZITADEL_CLIENT_ID!,
            // PKCE takes the place of a client secret
            pkce: true,
            tokenEndpointAuth: { method: "none" },
            scopes: ["openid", "profile", "email"],
            requireIdTokenVerification: true,
            requireEmailVerification: true,
            // Takes over a changed name or address at the next sign-in
            overrideUserInfo: true,
          },
        ],
      }),
    ],
    // Nobody may act in another person's name, and accounts and passwords
    // only exist at Zitadel. With update-user an admin could give an account
    // their own address and then sign in to it.
    disabledPaths: [
      "/admin/impersonate-user",
      "/admin/create-user",
      "/admin/set-user-password",
      "/admin/update-user",
      "/admin/list-user-sessions",
      // Names come from Zitadel
      "/update-user",
    ],
    // The default of 3 in 10 seconds would lock out friends on the same Wi-Fi.
    // Guessing passwords is only possible at Zitadel, which has its own limits.
    rateLimit: {
      customRules: { "/sign-in/social": { window: 10, max: 30 } },
    },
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
    env.ZITADEL_ISSUER &&
    env.ZITADEL_CLIENT_ID &&
    env.R2_ENDPOINT &&
    env.R2_ACCESS_KEY_ID &&
    env.R2_SECRET_ACCESS_KEY
  );

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  isAdmin: boolean;
  code: string;
  avatarUrl: string | null;
};

export async function getCurrentUser(
  headers: Headers,
): Promise<CurrentUser | null> {
  if (!isConfigured()) return null;
  const session = await getAuth().api.getSession({ headers });
  if (!session) return null;
  const { id, name, email, role, avatar } = session.user;
  return {
    id,
    name,
    email,
    isAdmin: role === "admin",
    code: personCode(id),
    avatarUrl: await avatarUrl(id, avatar),
  };
}
