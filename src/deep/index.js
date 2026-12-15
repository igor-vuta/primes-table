import { generatePrimes as firstPrimes } from '../simple/index.js';
import { randomDistinctPrimes } from './randomPrimes.js';

/**
 * Deep mode: everything the simple solution in ../simple does, plus random
 * primes and lookup by position for tables far too large to list.
 */
export const MODES = Object.freeze(['first', 'random']);

/**
 * N primes for the multiplication table.
 *
 * @param {object} options
 * @param {number} options.n how many primes, at least 1
 * @param {'first' | 'random'} [options.mode='first'] the first N primes, or N distinct random primes
 * @param {string} [options.algorithm='sieve'] which algorithm to use in 'first' mode
 * @param {() => number} [options.random] random source for 'random' mode
 * @returns {number[]}
 */
export function generatePrimes({ n, mode = 'first', algorithm, random } = {}) {
  if (mode === 'random') return randomDistinctPrimes(n, { random });
  if (mode !== 'first') {
    throw new RangeError(`Unknown mode "${mode}". Choose one of: ${MODES.join(', ')}`);
  }
  return firstPrimes(n, algorithm);
}

export { estimateNthPrime, locatePrime, nthPrime, primesFromPosition } from './nthPrime.js';
