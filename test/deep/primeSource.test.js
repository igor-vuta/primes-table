import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BLOCK_SIZE, ListedPrimes, PositionalPrimes } from '../../public/deep-page/primeSource.js';
import { estimateNthPrime, primesFromPosition } from '../../src/deep/nthPrime.js';

/** Waits until queued promise callbacks have run. */
const settle = () => new Promise((done) => setImmediate(done));

/** A fetchRange that records calls and answers from the real algorithm. */
function recordingFetch({ fail = false } = {}) {
  const calls = [];
  const hints = [];
  const fetchRange = async (start, count, known) => {
    calls.push([start, count]);
    hints.push(known);
    if (fail) throw new Error('offline');
    return primesFromPosition(start, count, known);
  };
  return { calls, hints, fetchRange };
}

describe('ListedPrimes', () => {
  it('serves primes from memory', () => {
    const source = new ListedPrimes([2, 3, 5]);
    assert.equal(source.n, 3);
    assert.equal(source.largest, 5);
    assert.equal(source.get(1), 3);
    assert.equal(source.approx(2), 5);
    assert.equal(source.isLoading(), false);
    source.request(0, 2); // no-op
  });
});

describe('PositionalPrimes', () => {
  it('estimates until loaded, then knows exact primes', async () => {
    const { calls, fetchRange } = recordingFetch();
    let loads = 0;
    const n = 1_000_000_000;
    const source = new PositionalPrimes({ n, fetchRange, estimate: estimateNthPrime, onLoad: () => loads++ });

    // The constructor asks for the block holding the largest prime.
    assert.equal(calls.length, 1);
    assert.equal(source.get(n - 1), undefined);
    assert.ok(Math.abs(source.approx(n - 1) / 22_801_763_489 - 1) < 1e-4);
    assert.equal(source.isLoading(), true);

    await settle();
    assert.equal(source.largest, 22_801_763_489);
    assert.equal(source.get(n - 1), 22_801_763_489);
    assert.equal(loads, 1);
    assert.equal(source.isLoading(), false);
  });

  it('fetches adjacent missing blocks in one request, cutting the last block at N', async () => {
    const { calls, fetchRange } = recordingFetch();
    const source = new PositionalPrimes({ n: 600, fetchRange, estimate: estimateNthPrime });
    source.request(0, 599);
    source.request(10, 20); // already pending: no new calls
    assert.deepEqual(calls, [[513, 88], [1, 512]]);
    await settle();
    assert.equal(source.get(0), 2);
    assert.equal(source.get(BLOCK_SIZE), 1621); // the 257th prime
    assert.equal(source.get(599), 4409); // the 600th prime
    source.request(0, 599);
    assert.equal(calls.length, 2, 'nothing refetched');
  });

  it('passes the prime just before a run as a shortcut, when it is loaded', async () => {
    const { calls, hints, fetchRange } = recordingFetch();
    const source = new PositionalPrimes({ n: 5_000_000, fetchRange, estimate: estimateNthPrime });
    source.request(3_000_000, 3_000_000);
    await settle();
    const block = Math.floor(3_000_000 / BLOCK_SIZE);
    const lastLoaded = source.get((block + 1) * BLOCK_SIZE - 1);
    source.request((block + 1) * BLOCK_SIZE, (block + 1) * BLOCK_SIZE);
    assert.equal(hints[1], undefined, 'nothing known before the first run');
    assert.deepEqual(hints.at(-1), { position: (block + 1) * BLOCK_SIZE, prime: lastLoaded });
    await settle();
    assert.deepEqual(source.get((block + 1) * BLOCK_SIZE), primesFromPosition((block + 1) * BLOCK_SIZE + 1, 1)[0]);
    assert.equal(calls.length, 3);
  });

  it('clamps requests to the table', async () => {
    const { calls, fetchRange } = recordingFetch();
    const source = new PositionalPrimes({ n: 10, fetchRange, estimate: estimateNthPrime });
    await settle();
    source.request(-50, 1e9);
    assert.deepEqual(calls, [[1, 10]]);
  });

  it('retries a block after a failed fetch', async () => {
    const { calls, fetchRange } = recordingFetch({ fail: true });
    const source = new PositionalPrimes({ n: 10, fetchRange, estimate: estimateNthPrime });
    await settle();
    assert.equal(source.get(0), undefined);
    source.request(0, 0);
    assert.equal(calls.length, 2);
  });

  it('limits runs to 16 blocks and how many blocks load at once', () => {
    const { calls, fetchRange } = recordingFetch();
    const source = new PositionalPrimes({ n: 1e7, fetchRange, estimate: estimateNthPrime });
    source.request(0, 1e6);
    assert.deepEqual(calls.slice(1).map(([, count]) => count), [4096, 4096, 4096]);
    assert.ok(source.pending.size <= 49);
  });

  it('forgets the oldest blocks beyond its cache size', async () => {
    const fetchRange = async (start, count) => Array.from({ length: count }, (_, k) => start + k);
    const source = new PositionalPrimes({ n: 1e9, fetchRange, estimate: estimateNthPrime });
    await settle();
    for (let b = 0; b < 2100; b += 20) {
      source.request(b * BLOCK_SIZE, (b + 20) * BLOCK_SIZE - 1);
      await settle();
    }
    assert.ok(source.blocks.size <= 2048);
    assert.equal(source.get(0), undefined, 'first block evicted');
    assert.equal(source.get(2099 * BLOCK_SIZE), 2099 * BLOCK_SIZE + 1);
  });
});
