import { ALGORITHMS, MODES } from './primes/index.js';

/** Large enough to be interesting, small enough that the JSON stays a few MB. */
export const MAX_N = 1_000_000;

/**
 * Validates user input (the web query string or CLI arguments) into options for generatePrimes.
 * Returns { options } on success or { error } with a message for the user.
 *
 * @param {URLSearchParams} params
 */
export function parseOptions(params) {
  const rawN = (params.get('n') ?? '').trim();
  if (!/^\d+$/.test(rawN)) {
    return { error: 'N must be a whole number, for example 10' };
  }
  const n = Number(rawN);
  if (n < 1) return { error: 'N must be at least 1' };
  if (n > MAX_N) return { error: `N must be at most ${MAX_N.toLocaleString('en-GB')}` };

  const mode = params.get('mode') ?? 'first';
  if (!MODES.includes(mode)) {
    return { error: `mode must be one of: ${MODES.join(', ')}` };
  }

  const algorithm = params.get('algorithm') ?? 'sieve';
  if (!Object.hasOwn(ALGORITHMS, algorithm)) {
    return { error: `algorithm must be one of: ${Object.keys(ALGORITHMS).join(', ')}` };
  }

  return { options: { n, mode, algorithm } };
}
