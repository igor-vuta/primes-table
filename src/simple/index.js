import { firstNPrimes as sieve } from './sieveOfEratosthenes.js';
import { firstNPrimes as trialDivision } from './trialDivision.js';

/**
 * Every prime algorithm shares one signature: (n) => the first n primes, ascending.
 * To plug in a new one, write a module that exports such a function and add it here.
 */
export const ALGORITHMS = Object.freeze({ sieve, trialDivision });

/**
 * The first `n` primes, by the chosen algorithm.
 *
 * @param {number} n how many primes, at least 1
 * @param {keyof ALGORITHMS} [algorithm='sieve']
 * @returns {number[]}
 */
export function generatePrimes(n, algorithm = 'sieve') {
  if (!Object.hasOwn(ALGORITHMS, algorithm)) {
    throw new RangeError(`Unknown algorithm "${algorithm}". Choose one of: ${Object.keys(ALGORITHMS).join(', ')}`);
  }
  return ALGORITHMS[algorithm](n);
}
