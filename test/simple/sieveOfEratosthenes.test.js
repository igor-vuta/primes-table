import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  firstNPrimes,
  primesUpTo,
  upperBoundForNthPrime,
} from '../../src/simple/sieveOfEratosthenes.js';

const FIRST_25_PRIMES = [
  2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97,
];

describe('primesUpTo', () => {
  it('returns no primes below 2', () => {
    assert.deepEqual(primesUpTo(-5), []);
    assert.deepEqual(primesUpTo(0), []);
    assert.deepEqual(primesUpTo(1), []);
  });

  it('includes the limit when it is prime', () => {
    assert.deepEqual(primesUpTo(2), [2]);
    assert.deepEqual(primesUpTo(3), [2, 3]);
    assert.deepEqual(primesUpTo(13), [2, 3, 5, 7, 11, 13]);
  });

  it('excludes the limit when it is composite', () => {
    assert.deepEqual(primesUpTo(9), [2, 3, 5, 7]);
  });

  it('finds all 25 primes below 100', () => {
    assert.deepEqual(primesUpTo(100), FIRST_25_PRIMES);
  });

  it('crosses out squares of primes', () => {
    const primes = primesUpTo(200);
    for (const square of [9, 25, 49, 121, 169]) {
      assert.ok(!primes.includes(square), `${square} should not be prime`);
    }
  });

  it('stops after maxCount primes', () => {
    assert.deepEqual(primesUpTo(100, 4), [2, 3, 5, 7]);
    assert.deepEqual(primesUpTo(100, 1), [2]);
    assert.deepEqual(primesUpTo(100, 0), []);
  });
});

describe('upperBoundForNthPrime', () => {
  it('is at least the nth prime for every n up to 2000', () => {
    const primes = primesUpTo(20_000);
    for (let n = 1; n <= 2000; n++) {
      assert.ok(upperBoundForNthPrime(n) >= primes[n - 1], `bound too small for n = ${n}`);
    }
  });

  it('rejects invalid n', () => {
    assert.throws(() => upperBoundForNthPrime(0), RangeError);
  });
});

describe('firstNPrimes', () => {
  it('returns [2] for N = 1', () => {
    assert.deepEqual(firstNPrimes(1), [2]);
  });

  it('matches the example table for N = 3', () => {
    assert.deepEqual(firstNPrimes(3), [2, 3, 5]);
  });

  it('handles N = 6, where the bound formula takes over', () => {
    assert.deepEqual(firstNPrimes(5), [2, 3, 5, 7, 11]);
    assert.deepEqual(firstNPrimes(6), [2, 3, 5, 7, 11, 13]);
  });

  it('returns exactly N primes', () => {
    assert.deepEqual(firstNPrimes(25), FIRST_25_PRIMES);
    assert.equal(firstNPrimes(1000).length, 1000);
  });

  it('knows the 10,000th prime', () => {
    const primes = firstNPrimes(10_000);
    assert.equal(primes.length, 10_000);
    assert.equal(primes.at(-1), 104_729);
  });

  it('rejects N that is not a whole number of at least 1', () => {
    for (const bad of [0, -1, 2.5, NaN, Infinity, '10']) {
      assert.throws(() => firstNPrimes(bad), RangeError, `should reject ${bad}`);
    }
  });
});
