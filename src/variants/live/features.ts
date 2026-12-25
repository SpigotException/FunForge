/** Everybody has their own account, so events and photos can belong to people */
export const HAS_ACCOUNTS = true;

/** The deployment checks the new version itself and rolls back if it fails */
export const EXIT_ON_FAILED_START = false;

/** Folders with the database changes, brought in at every start */
export const MIGRATIONS = [{ migrationsFolder: "drizzle" }];
