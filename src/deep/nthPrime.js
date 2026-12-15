import { validateCount } from '../simple/validateCount.js';
import { firstNPrimes } from '../simple/sieveOfEratosthenes.js';
import { countPrimesUpTo } from './countPrimes.js';
import { primesInRange } from './segmentedSieve.js';

/**
 * Primes by position, for tables far too big to list: the 1,000,000,000th
 * prime and its neighbours without generating the 999,999,999 before it.
 *
 *  1. Estimate where the start-th prime lies (a few hundred thousand off at 1e9).
 *  2. Step a safe margin below the estimate, to a point `low`, and count
 *     exactly how many primes are below it: π(low).
 *  3. Sieve forward from `low` in segments, counting, until reaching the
 *     start-th prime; collect `count` primes from there.
 */

/** Below this, plain sieving from 2 is faster than counting. */
const DIRECT_SIEVE_LIMIT = 2_000_000;
const SEGMENT_SIZE = 1 << 21;

/**
 * Approximate value of the nth prime (Cipolla's asymptotic expansion).
 * Relative error is under 1e-5 at n = 1e9. Used to aim the exact search and
 * to colour zoomed-out views where exactness can't be seen anyway.
 *
 * @param {number} n position, at least 1
 * @returns {number}
 */
export function estimateNthPrime(n) {
  if (n < 6) return [2, 3, 5, 7, 11][n - 1] ?? 2;
  const ln = Math.log(n);
  const lnln = Math.log(ln);
  return n * (ln + lnln - 1 + (lnln - 2) / ln - (lnln * lnln - 6 * lnln + 11) / (2 * ln * ln));
}

/** A known prime may be used as a shortcut if it is at most this many primes before `start`. */
export const MAX_HINT_DISTANCE = 1_000_000;

/**
 * `count` consecutive primes starting at position `start` (1-based: position 1 is 2).
 *
 * Counting primes is the expensive step (seconds near 10^12). If the caller
 * already knows a prime shortly before `start` and its position, for
 * example the last prime of the block it loaded before, pass it as `known`
 * and the search simply sieves forward from there instead.
 *
 * @param {number} start position of the first prime wanted, at least 1
 * @param {number} count how many primes, at least 1
 * @param {{ position: number, prime: number }} [known] the prime at `position`, which is before `start`
 * @returns {number[]}
 */
export function primesFromPosition(start, count, known) {
  validateCount(start);
  validateCount(count);
  const end = start + count - 1;
  if (end <= DIRECT_SIEVE_LIMIT) return firstNPrimes(end).slice(start - 1);

  const useHint = known && known.position < start && start - known.position <= MAX_HINT_DISTANCE;
  let { low, primesBelow } = useHint
    ? { low: known.prime, primesBelow: known.position }
    : countedStartingPoint(start);
  const result = [];
  let position = primesBelow; // position of the last prime seen
  while (result.length < count) {
    const high = low + SEGMENT_SIZE;
    for (const p of primesInRange(low + 1, high)) {
      position++;
      if (position >= start) {
        result.push(p);
        if (result.length === count) break;
      }
    }
    low = high;
  }
  return result;
}

/** The nth prime. */
export function nthPrime(n) {
  return primesFromPosition(n, 1)[0];
}

/**
 * Where a number sits among the primes: the opposite of nthPrime.
 * `position` is the position of the largest prime <= value (0 below 2).
 *
 * @param {number} value whole number, at least 1
 * @returns {{ position: number, isPrime: boolean }}
 */
export function locatePrime(value) {
  validateCount(value);
  return { position: countPrimesUpTo(value), isPrime: primesInRange(value, value).length === 1 };
}

/**
 * A number `low` with π(low) < start, close below the start-th prime, plus π(low).
 * The margin is a few times the estimate's typical error; if it was not enough,
 * step further down and count again (rare).
 */
function countedStartingPoint(start) {
  const estimate = estimateNthPrime(start);
  let margin = Math.max(2 * Math.sqrt(estimate) * Math.log(estimate), 1000);
  for (;;) {
    const low = Math.max(2, Math.floor(estimate - margin));
    const primesBelow = countPrimesUpTo(low);
    if (primesBelow < start) return { low, primesBelow };
    margin *= 4;
  }
}
