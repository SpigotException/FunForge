import "server-only";

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { env } from "~/env";
import * as schema from "./schema";

const connect = () => {
  if (!env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set, see .env.example");
  }
  return drizzle(
    postgres(env.DATABASE_URL, { max: 5, onnotice: () => undefined }),
    { schema },
  );
};

// Kept on globalThis so that hot reloads do not open more connections
const store = globalThis as { database?: ReturnType<typeof connect> };

/** Connects on first use, since the image is built without a database. */
export const db = () => (store.database ??= connect());
