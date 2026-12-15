import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { firstNPrimes as trialDivision } from '../../src/simple/trialDivision.js';
import { firstNPrimes as sieve } from '../../src/simple/sieveOfEratosthenes.js';

describe('trial division', () => {
  it('returns the first primes', () => {
    assert.deepEqual(trialDivision(1), [2]);
    assert.deepEqual(trialDivision(3), [2, 3, 5]);
    assert.deepEqual(trialDivision(10), [2, 3, 5, 7, 11, 13, 17, 19, 23, 29]);
  });

  it('rejects invalid N', () => {
    assert.throws(() => trialDivision(0), RangeError);
    assert.throws(() => trialDivision(1.5), RangeError);
  });

  it('agrees with the sieve for every N up to 500', () => {
    const reference = trialDivision(500);
    for (let n = 1; n <= 500; n++) {
      assert.deepEqual(sieve(n), reference.slice(0, n), `mismatch at N = ${n}`);
    }
  });

  it('agrees with the sieve for N = 20,000', () => {
    assert.deepEqual(sieve(20_000), trialDivision(20_000));
  });
});
