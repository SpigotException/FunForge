import { EXIT_ON_FAILED_START, MIGRATIONS } from "~/variant/features";

/** Brings the database up to date before the server takes requests. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || !process.env.DATABASE_URL) {
    return;
  }
  const { migrate } = await import("drizzle-orm/postgres-js/migrator");
  const { db } = await import("./server/db");
  try {
    for (const migrations of MIGRATIONS) await migrate(db(), migrations);
  } catch (error) {
    if (!EXIT_ON_FAILED_START) throw error;
    console.error("The database is not ready:", error);
    process.exit(1);
  }
}
