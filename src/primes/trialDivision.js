import { validateCount } from './validateCount.js';

/**
 * Trial division: test each odd candidate against the primes found so far,
 * up to its square root. Simple and obviously correct, but much slower than
 * the sieve for large N (roughly O(N * sqrt(p_N) / log p_N)).
 *
 * Kept as a second, pluggable algorithm and as an independent reference to
 * check the sieve against in tests.
 *
 * @param {number} n whole number, at least 1
 * @returns {number[]} the first n primes, ascending
 */
export function firstNPrimes(n) {
  validateCount(n);
  const primes = [2];
  for (let candidate = 3; primes.length < n; candidate += 2) {
    if (isPrimeGiven(candidate, primes)) primes.push(candidate);
  }
  return primes;
}

/** True if no known prime up to sqrt(candidate) divides it. */
function isPrimeGiven(candidate, primes) {
  for (const p of primes) {
    if (p * p > candidate) return true;
    if (candidate % p === 0) return false;
  }
  return true;
}
