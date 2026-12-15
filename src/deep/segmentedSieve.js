import { primesUpTo } from '../simple/sieveOfEratosthenes.js';
import { integerSqrt } from './countPrimes.js';

/**
 * Segmented Sieve of Eratosthenes: the primes in [low, high] without sieving
 * everything below `low`. Only the primes up to sqrt(high) are needed to cross
 * out composites in the segment, so finding primes near 10^11 needs a sieve of
 * just ~300,000 base primes plus the segment itself.
 *
 * Like the plain sieve, only odd numbers are stored.
 *
 * @param {number} low
 * @param {number} high
 * @returns {number[]} primes p with low <= p <= high, ascending
 */
export function primesInRange(low, high) {
  low = Math.max(Math.ceil(low), 2);
  high = Math.floor(high);
  if (high < low) return [];

  const result = low <= 2 ? [2] : [];
  const firstOdd = Math.max(low % 2 === 0 ? low + 1 : low, 3);
  if (firstOdd > high) return result;

  // isComposite[i] describes the odd number firstOdd + 2i.
  const size = Math.floor((high - firstOdd) / 2) + 1;
  const isComposite = new Uint8Array(size);

  for (const p of basePrimes(integerSqrt(high))) {
    if (p * p > high) break;
    if (p === 2) continue;
    // First odd multiple of p that is >= max(p^2, firstOdd).
    let start = Math.max(p * p, Math.ceil(firstOdd / p) * p);
    if (start % 2 === 0) start += p;
    for (let m = start; m <= high; m += 2 * p) {
      isComposite[(m - firstOdd) / 2] = 1;
    }
  }

  for (let i = 0; i < size; i++) {
    if (!isComposite[i]) result.push(firstOdd + 2 * i);
  }
  return result;
}

/** The base primes are reused across segments, so keep the largest list made so far. */
let cachedBase = [2];
let cachedLimit = 2;
function basePrimes(limit) {
  if (limit > cachedLimit) {
    cachedLimit = Math.max(limit, cachedLimit * 2);
    cachedBase = primesUpTo(cachedLimit);
  }
  return cachedBase;
}
