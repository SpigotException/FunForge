/** Everybody in the home network shares one profile */
export const HAS_ACCOUNTS = false;

/**
 * After a restart of the NAS the app can be up before the database. Docker
 * then starts it again until the database answers.
 */
export const EXIT_ON_FAILED_START = true;
