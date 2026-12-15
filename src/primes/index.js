import { firstNPrimes as sieveOfEratosthenes } from './sieveOfEratosthenes.js';
import { firstNPrimes as trialDivision } from './trialDivision.js';
import { randomDistinctPrimes } from './randomPrimes.js';

/**
 * Every prime algorithm shares one signature: (n) => the first n primes, ascending.
 * To plug in a new one, write a module that exports such a function and add it here.
 */
export const ALGORITHMS = Object.freeze({
  sieve: sieveOfEratosthenes,
  trialDivision,
});

export const MODES = Object.freeze(['first', 'random']);

/**
 * Generates N primes for the multiplication table.
 *
 * @param {object} options
 * @param {number} options.n how many primes, at least 1
 * @param {'first' | 'random'} [options.mode='first'] the first N primes, or N distinct random primes
 * @param {keyof ALGORITHMS} [options.algorithm='sieve'] which algorithm to use in 'first' mode
 * @param {() => number} [options.random] random source for 'random' mode
 * @returns {number[]}
 */
export function generatePrimes({ n, mode = 'first', algorithm = 'sieve', random } = {}) {
  if (mode === 'random') return randomDistinctPrimes(n, { random });
  if (mode !== 'first') {
    throw new RangeError(`Unknown mode "${mode}". Choose one of: ${MODES.join(', ')}`);
  }

  if (!Object.hasOwn(ALGORITHMS, algorithm)) {
    throw new RangeError(
      `Unknown algorithm "${algorithm}". Choose one of: ${Object.keys(ALGORITHMS).join(', ')}`,
    );
  }
  return ALGORITHMS[algorithm](n);
}

// Lookup by position, for tables too large to list.
export { estimateNthPrime, locatePrime, nthPrime, primesFromPosition, MAX_HINT_DISTANCE } from './nthPrime.js';
