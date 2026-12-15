import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { htmlTable } from '../../src/simple/htmlTable.js';
import { firstNPrimes } from '../../src/simple/sieveOfEratosthenes.js';

/**
 * Time budgets are deliberately generous (a fast laptop does these in a few ms)
 * so the tests stay reliable on slow CI machines, while still failing loudly if
 * someone swaps in a quadratic algorithm.
 */
function timeIt(fn) {
  const start = performance.now();
  const result = fn();
  return { result, ms: performance.now() - start };
}

describe('sieve performance', () => {
  it('generates the first 100,000 primes in under 250 ms', () => {
    const { result, ms } = timeIt(() => firstNPrimes(100_000));
    assert.equal(result.at(-1), 1_299_709);
    assert.ok(ms < 250, `took ${ms.toFixed(1)} ms`);
  });

  it('generates the first 1,000,000 primes in under 2 s', () => {
    const { result, ms } = timeIt(() => firstNPrimes(1_000_000));
    assert.equal(result.at(-1), 15_485_863);
    assert.ok(ms < 2000, `took ${ms.toFixed(1)} ms`);
  });

  it('builds the 100 x 100 page table in under 50 ms, algorithm and HTML together', () => {
    const { result, ms } = timeIt(() => htmlTable(firstNPrimes(100)));
    assert.match(result, /292681/); // 541 x 541
    assert.ok(ms < 50, `took ${ms.toFixed(1)} ms`);
  });
});
