/**
 * Size limits, shared by the server, the CLI and the web page.
 * The page imports this file directly, so it must stay free of Node-only code.
 */

/** Up to this N, all N primes are generated and sent at once (a few MB of JSON at most). */
export const MAX_LISTED_N = 1_000_000;

/**
 * Largest table. Beyond MAX_LISTED_N the primes are fetched by position, only
 * for the part of the table on screen. At N = 10^12 the last prime is about
 * 3 x 10^13 and finding it from scratch takes ~10 s, so this is where it stops
 * being fun.
 */
export const MAX_TABLE_N = 1_000_000_000_000;

/** Largest number that can be looked up: just above the 10^12-th prime, 29,996,224,275,833. */
export const MAX_LOOKUP_VALUE = 30_000_000_000_000;

/** Most primes returned by one position request. */
export const MAX_RANGE_COUNT = 4096;
