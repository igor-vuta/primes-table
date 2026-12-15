import { validateCount } from './validateCount.js';

/**
 * Sieve of Eratosthenes.
 *
 * Idea: write down every number up to a limit, then for each prime p cross out
 * its multiples. Whatever is never crossed out is prime. This generates all the
 * primes in one pass instead of testing numbers one by one, which is what makes
 * it fast: about O(L log log L) work for a limit L.
 *
 * Two optimisations keep it lean:
 *  - Only odd numbers are stored (2 is the only even prime), halving memory and work.
 *  - Crossing out for p starts at p * p, because smaller multiples of p were
 *    already crossed out by smaller primes.
 */

/**
 * An upper bound for the nth prime, so the sieve knows how far to go.
 *
 * For n >= 6 the nth prime is below n * (ln n + ln ln n) (Rosser's theorem).
 * The first five primes are all below 12.
 *
 * @param {number} n
 * @returns {number}
 */
export function upperBoundForNthPrime(n) {
  validateCount(n);
  if (n < 6) return 11;
  const ln = Math.log(n);
  return Math.ceil(n * (ln + Math.log(ln)));
}

/**
 * All primes up to and including `limit`, in ascending order.
 * Stops early once `maxCount` primes have been found.
 *
 * @param {number} limit
 * @param {number} [maxCount=Infinity]
 * @returns {number[]}
 */
export function primesUpTo(limit, maxCount = Infinity) {
  if (limit < 2 || maxCount < 1) return [];

  // isComposite[i] describes the odd number 2i + 1 (index 0 is the number 1).
  const lastIndex = Math.floor((limit - 1) / 2);
  const isComposite = new Uint8Array(lastIndex + 1);

  for (let i = 1; ; i++) {
    const p = 2 * i + 1;
    if (p * p > limit) break;
    if (isComposite[i]) continue;
    // Step by 2p: p * p is odd, and adding p would land on even numbers we don't store.
    for (let multiple = p * p; multiple <= limit; multiple += 2 * p) {
      isComposite[(multiple - 1) / 2] = 1;
    }
  }

  const primes = [2];
  for (let i = 1; i <= lastIndex && primes.length < maxCount; i++) {
    if (!isComposite[i]) primes.push(2 * i + 1);
  }
  return primes;
}

/**
 * The first `n` primes, in ascending order.
 *
 * @param {number} n whole number, at least 1
 * @returns {number[]}
 */
export function firstNPrimes(n) {
  return primesUpTo(upperBoundForNthPrime(n), n);
}
