import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ALGORITHMS, generatePrimes } from '../../src/simple/index.js';

describe('generatePrimes', () => {
  it('uses the sieve unless told otherwise', () => {
    assert.deepEqual(generatePrimes(3), [2, 3, 5]);
  });

  it('gives the same answer with every registered algorithm', () => {
    for (const algorithm of Object.keys(ALGORITHMS)) {
      assert.deepEqual(generatePrimes(100, algorithm), generatePrimes(100), algorithm);
    }
  });

  it('rejects unknown algorithms and invalid N', () => {
    assert.throws(() => generatePrimes(3, 'magic'), /Unknown algorithm/);
    assert.throws(() => generatePrimes(3, 'toString'), /Unknown algorithm/);
    assert.throws(() => generatePrimes(0), RangeError);
    assert.throws(() => generatePrimes(2.5), RangeError);
  });
});
