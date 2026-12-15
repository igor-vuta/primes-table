/**
 * Where the page gets primes from. The renderer only ever asks a source two
 * things, by 0-based index:
 *   - get(i):    the exact prime, or undefined if it isn't loaded yet;
 *   - approx(i): a value that is good enough for colouring and layout, always available.
 *
 * Two implementations:
 *   - ListedPrimes:     all N primes in memory (N up to a million).
 *   - PositionalPrimes: primes fetched in blocks by position, only for the
 *                       part of the table on screen (N up to a trillion).
 *
 * No DOM access here, so it is unit-tested in Node.
 */

export class ListedPrimes {
  /** @param {number[]} primes */
  constructor(primes) {
    this.primes = primes;
    this.n = primes.length;
    this.largest = primes.at(-1);
  }

  get(i) {
    return this.primes[i];
  }

  approx(i) {
    return this.primes[i];
  }

  /** Everything is already loaded. */
  request() {}

  isLoading() {
    return false;
  }
}

export const BLOCK_SIZE = 256;
const MAX_CACHED_BLOCKS = 2048;
const MAX_PENDING_BLOCKS = 24;

export class PositionalPrimes {
  /**
   * @param {object} options
   * @param {number} options.n table size
   * @param {(start: number, count: number) => Promise<number[]>} options.fetchRange
   *        primes at 1-based positions start .. start + count - 1
   * @param {(position: number) => number} options.estimate approximate nth prime
   * @param {() => void} [options.onLoad] called whenever new primes arrive
   */
  constructor({ n, fetchRange, estimate, onLoad = () => {} }) {
    this.n = n;
    this.fetchRange = fetchRange;
    this.estimate = estimate;
    this.onLoad = onLoad;
    this.blocks = new Map(); // block number -> number[] (Map keeps insertion order: oldest first)
    this.pending = new Set();
    this.largest = estimate(n);
    this.request(n - 1, n - 1); // the exact largest prime, for the colour scale
  }

  get(i) {
    const block = this.blocks.get(Math.floor(i / BLOCK_SIZE));
    return block?.[i % BLOCK_SIZE];
  }

  approx(i) {
    return this.get(i) ?? this.estimate(i + 1);
  }

  isLoading() {
    return this.pending.size > 0;
  }

  /**
   * Starts loading the blocks that cover indices first..last, nearest first,
   * skipping ones already loaded or on their way.
   */
  request(first, last) {
    first = Math.max(0, first);
    last = Math.min(this.n - 1, last);
    for (let b = Math.floor(first / BLOCK_SIZE); b <= Math.floor(last / BLOCK_SIZE); b++) {
      if (this.pending.size >= MAX_PENDING_BLOCKS) return;
      if (this.blocks.has(b) || this.pending.has(b)) continue;
      this.loadBlock(b);
    }
  }

  async loadBlock(b) {
    this.pending.add(b);
    const start = b * BLOCK_SIZE + 1;
    const count = Math.min(BLOCK_SIZE, this.n - b * BLOCK_SIZE);
    try {
      const primes = await this.fetchRange(start, count);
      this.blocks.set(b, primes);
      if (b * BLOCK_SIZE + count === this.n) this.largest = primes.at(-1);
      this.evictOldBlocks();
    } catch {
      // Leave the block unloaded; the next request() will try again.
    } finally {
      this.pending.delete(b);
    }
    this.onLoad();
  }

  evictOldBlocks() {
    for (const b of this.blocks.keys()) {
      if (this.blocks.size <= MAX_CACHED_BLOCKS) return;
      this.blocks.delete(b);
    }
  }
}

/**
 * The exact product of two primes as a string with thousands separators.
 * Products above 2^53 lose precision as plain numbers, so those use BigInt.
 */
export function exactProduct(a, b) {
  const product = a * b;
  if (Number.isSafeInteger(product)) return product.toLocaleString('en-US');
  return (BigInt(a) * BigInt(b)).toLocaleString('en-US');
}
