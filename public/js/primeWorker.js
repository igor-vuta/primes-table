/**
 * Web Worker that runs the prime algorithms in the browser, off the main
 * thread, when there is no Node server (on GitHub Pages). It imports the very
 * same modules the server uses, from src/primes (served at ../primes/).
 *
 * Messages in:  { id, kind: 'list', options: { n, mode, algorithm } }
 *               { id, kind: 'range', options: { start, count, known? } }
 *               { id, kind: 'position', options: { value } }
 * Messages out: { id, result: { ...options, elapsedMs, primes } }   (position: { position, isPrime })
 *               or { id, error }
 */
import { generatePrimes, locatePrime, primesFromPosition } from '../primes/index.js';

const handlers = {
  list: (options) => ({ primes: generatePrimes(options) }),
  range: ({ start, count, known }) => ({ primes: primesFromPosition(start, count, known) }),
  position: ({ value }) => locatePrime(value),
};

self.addEventListener('message', ({ data: { id, kind, options } }) => {
  try {
    const started = performance.now();
    const answer = handlers[kind](options);
    const elapsedMs = Number((performance.now() - started).toFixed(3));
    self.postMessage({ id, result: { ...options, elapsedMs, ...answer } });
  } catch (error) {
    self.postMessage({ id, error: error.message });
  }
});
