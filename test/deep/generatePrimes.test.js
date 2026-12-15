import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generatePrimes } from '../../src/deep/index.js';
import { ALGORITHMS } from '../../src/simple/index.js';
import { randomDistinctPrimes } from '../../src/deep/randomPrimes.js';
import { primesUpTo } from '../../src/simple/sieveOfEratosthenes.js';

/** Small deterministic random source so random-mode tests are repeatable. */
function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

describe('generatePrimes', () => {
  it('defaults to the first N primes using the sieve', () => {
    assert.deepEqual(generatePrimes({ n: 3 }), [2, 3, 5]);
  });

  it('gives the same answer with every registered algorithm', () => {
    for (const algorithm of Object.keys(ALGORITHMS)) {
      assert.deepEqual(generatePrimes({ n: 100, algorithm }), generatePrimes({ n: 100 }), algorithm);
    }
  });

  it('rejects unknown algorithms and modes', () => {
    assert.throws(() => generatePrimes({ n: 3, algorithm: 'magic' }), /Unknown algorithm/);
    assert.throws(() => generatePrimes({ n: 3, algorithm: 'toString' }), /Unknown algorithm/);
    assert.throws(() => generatePrimes({ n: 3, mode: 'sideways' }), /Unknown mode/);
  });

  it('rejects invalid N in either mode', () => {
    assert.throws(() => generatePrimes({ n: 0 }), RangeError);
    assert.throws(() => generatePrimes({ n: 0, mode: 'random' }), RangeError);
    assert.throws(() => generatePrimes(), RangeError);
  });

  it('supports random mode', () => {
    const primes = generatePrimes({ n: 10, mode: 'random', random: seededRandom(1) });
    assert.equal(primes.length, 10);
  });
});

describe('randomDistinctPrimes', () => {
  const pool = new Set(primesUpTo(1000));

  it('returns N distinct primes, sorted ascending', () => {
    const primes = randomDistinctPrimes(50, { limit: 1000, random: seededRandom(42) });
    assert.equal(primes.length, 50);
    assert.equal(new Set(primes).size, 50, 'no repeats');
    assert.ok(primes.every((p) => pool.has(p)), 'all prime and within the limit');
    assert.deepEqual(primes, [...primes].sort((a, b) => a - b));
  });

  it('is repeatable with the same random source', () => {
    const a = randomDistinctPrimes(20, { limit: 1000, random: seededRandom(7) });
    const b = randomDistinctPrimes(20, { limit: 1000, random: seededRandom(7) });
    assert.deepEqual(a, b);
  });

  it('can take every prime in the range', () => {
    assert.deepEqual(randomDistinctPrimes(pool.size, { limit: 1000 }), [...pool]);
  });

  it('refuses to pick more primes than the range holds', () => {
    assert.throws(() => randomDistinctPrimes(5, { limit: 10 }), /Only 4 primes exist/);
  });

  it('uses Math.random and a 10 million limit by default', () => {
    const primes = randomDistinctPrimes(5);
    assert.equal(new Set(primes).size, 5);
    assert.ok(primes.every((p) => p <= 10_000_000));
  });
});
