import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { countPrimesUpTo, integerSqrt } from '../../src/deep/countPrimes.js';
import { primesInRange } from '../../src/deep/segmentedSieve.js';
import { primesUpTo } from '../../src/simple/sieveOfEratosthenes.js';
import { estimateNthPrime, nthPrime, primesFromPosition } from '../../src/deep/nthPrime.js';
import { firstNPrimes } from '../../src/simple/sieveOfEratosthenes.js';

describe('countPrimesUpTo', () => {
  it('counts small ranges', () => {
    assert.equal(countPrimesUpTo(-3), 0);
    assert.equal(countPrimesUpTo(1), 0);
    assert.equal(countPrimesUpTo(2), 1);
    assert.equal(countPrimesUpTo(10), 4);
    assert.equal(countPrimesUpTo(10.9), 4);
  });

  it('agrees with the sieve for every x up to 3,000', () => {
    const primes = primesUpTo(3000);
    let count = 0;
    for (let x = 0; x <= 3000; x++) {
      if (primes[count] === x) count++;
      assert.equal(countPrimesUpTo(x), count, `π(${x})`);
    }
  });

  it('matches known values of π(10^k) up to 10^10', () => {
    const known = [4, 25, 168, 1229, 9592, 78_498, 664_579, 5_761_455, 50_847_534, 455_052_511];
    known.forEach((expected, i) => assert.equal(countPrimesUpTo(10 ** (i + 1)), expected, `π(10^${i + 1})`));
  });
});

describe('integerSqrt', () => {
  it('rounds down exactly, even near perfect squares', () => {
    assert.equal(integerSqrt(0), 0);
    assert.equal(integerSqrt(15), 3);
    assert.equal(integerSqrt(16), 4);
    assert.equal(integerSqrt(999_999_999_999), 999_999);
    assert.equal(integerSqrt(1e12), 1e6);
  });
});

describe('primesInRange', () => {
  it('handles empty, tiny and even-bounded ranges', () => {
    assert.deepEqual(primesInRange(10, 5), []);
    assert.deepEqual(primesInRange(24, 28), []);
    assert.deepEqual(primesInRange(0, 2), [2]);
    assert.deepEqual(primesInRange(2, 3), [2, 3]);
    assert.deepEqual(primesInRange(1, 20), [2, 3, 5, 7, 11, 13, 17, 19]);
    assert.deepEqual(primesInRange(14, 30), [17, 19, 23, 29]);
  });

  it('agrees with the plain sieve on many windows', () => {
    const all = primesUpTo(200_000);
    for (const [low, high] of [[3, 3], [9, 9], [97, 211], [1000, 5000], [123_456, 199_999]]) {
      assert.deepEqual(primesInRange(low, high), all.filter((p) => p >= low && p <= high), `[${low}, ${high}]`);
    }
  });

  it('finds primes far from zero', () => {
    // The primes just above 10^12.
    assert.deepEqual(primesInRange(1e12, 1e12 + 100), [1_000_000_000_039, 1_000_000_000_061, 1_000_000_000_063, 1_000_000_000_091]);
  });
});

describe('estimateNthPrime', () => {
  it('is exact for the first five and close afterwards', () => {
    assert.deepEqual([1, 2, 3, 4, 5].map(estimateNthPrime), [2, 3, 5, 7, 11]);
    assert.ok(Math.abs(estimateNthPrime(1e9) / 22_801_763_489 - 1) < 1e-4);
  });
});

describe('primesFromPosition', () => {
  it('returns primes by 1-based position', () => {
    assert.deepEqual(primesFromPosition(1, 5), [2, 3, 5, 7, 11]);
    assert.deepEqual(primesFromPosition(4, 3), [7, 11, 13]);
  });

  it('agrees with listing every prime, across the direct-sieve limit', () => {
    const reference = firstNPrimes(2_000_100);
    assert.deepEqual(primesFromPosition(1_999_990, 30), reference.slice(1_999_989, 2_000_019));
    assert.deepEqual(primesFromPosition(2_000_001, 100), reference.slice(2_000_000, 2_000_100));
  });

  it('finds the 10^k-th primes', () => {
    assert.equal(nthPrime(1e6), 15_485_863);
    assert.equal(nthPrime(1e7), 179_424_673);
    assert.equal(nthPrime(1e8), 2_038_074_743);
    assert.equal(nthPrime(1e9), 22_801_763_489);
  });

  it('returns consecutive primes around the billionth, with none skipped', () => {
    const window = primesFromPosition(999_999_999, 3);
    assert.equal(window[1], 22_801_763_489);
    assert.deepEqual(primesInRange(window[0], window[2]), window);
  });

  it('gives the same primes when sieving forward from a known prime', () => {
    const known = { position: 49_999_000, prime: primesFromPosition(49_999_000, 1)[0] };
    assert.deepEqual(primesFromPosition(50_000_000, 50, known), primesFromPosition(50_000_000, 50));
  });

  it('ignores a known prime that is after start or too far before it', () => {
    // Deliberately bogus primes: if these hints were used, the result would be wrong.
    const tooFar = { position: 2_000_001, prime: 4 };
    assert.deepEqual(primesFromPosition(5_000_000, 3, tooFar), primesFromPosition(5_000_000, 3));
    const after = { position: 6_000_000, prime: 4 };
    assert.deepEqual(primesFromPosition(5_000_000, 3, after), primesFromPosition(5_000_000, 3));
  });

  it('rejects invalid positions and counts', () => {
    assert.throws(() => primesFromPosition(0, 1), RangeError);
    assert.throws(() => primesFromPosition(1, 0), RangeError);
  });
});
