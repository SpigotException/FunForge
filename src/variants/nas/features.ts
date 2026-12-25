/** Everybody in the home network shares one profile */
export const HAS_ACCOUNTS = false;

/** The start page shows the events under a heading for each year */
export const GROUP_EVENTS_BY_YEAR = true;

/**
 * After a restart of the NAS the app can be up before the database. Docker
 * then starts it again until the database answers.
 */
export const EXIT_ON_FAILED_START = true;

/**
 * Folders with the database changes, brought in at every start. The tables
 * that only this version has are counted on their own.
 */
export const MIGRATIONS = [
  { migrationsFolder: "drizzle" },
  {
    migrationsFolder: "src/variants/nas/drizzle",
    migrationsTable: "__drizzle_migrations_nas",
  },
];
