/** Brings the database up to date before the server takes requests. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || !process.env.DATABASE_URL) {
    return;
  }
  const { migrate } = await import("drizzle-orm/postgres-js/migrator");
  const { db } = await import("./server/db");
  await migrate(db(), { migrationsFolder: "drizzle" });
}
