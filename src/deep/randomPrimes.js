import { validateCount } from '../simple/validateCount.js';
import { primesUpTo } from '../simple/sieveOfEratosthenes.js';

/** Sieving up to 10 million gives 664,579 primes to choose from in ~20 ms. */
export const DEFAULT_RANDOM_LIMIT = 10_000_000;

/**
 * N distinct primes chosen at random from all primes up to `limit`, sorted ascending.
 *
 * The sieve generates every candidate in one pass; a partial Fisher–Yates
 * shuffle then picks N of them without repeats in O(N) swaps.
 *
 * @param {number} n whole number, at least 1
 * @param {object} [options]
 * @param {number} [options.limit] largest prime that may be picked
 * @param {() => number} [options.random] returns a float in [0, 1); injectable for tests
 * @returns {number[]}
 */
export function randomDistinctPrimes(n, { limit = DEFAULT_RANDOM_LIMIT, random = Math.random } = {}) {
  validateCount(n);
  const pool = primesUpTo(limit);
  if (n > pool.length) {
    throw new RangeError(`Only ${pool.length} primes exist up to ${limit}, cannot pick ${n}`);
  }

  // Partial Fisher–Yates: after step i, pool[0..i] is a uniform random sample.
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, n).sort((a, b) => a - b);
}
