/**
 * Where the page gets primes from. The renderer only ever asks a source two
 * things, by 0-based index:
 *   - get(i):    the exact prime, or undefined if it isn't loaded yet;
 *   - approx(i): a value that is good enough for colouring and layout, always available.
 *
 * Searching asks one more: locate(value), the index of the largest prime <= value
 * (-1 if there is none) and whether it is exactly that value.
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

  /** Binary search; works for random primes too, as they are sorted. */
  async locate(value) {
    let low = 0;
    let high = this.n;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (this.primes[middle] <= value) low = middle + 1;
      else high = middle;
    }
    return { index: low - 1, exact: this.primes[low - 1] === value };
  }

  /** Everything is already loaded. */
  request() {}

  isLoading() {
    return false;
  }
}

export const BLOCK_SIZE = 256;
const MAX_CACHED_BLOCKS = 2048;
const MAX_PENDING_BLOCKS = 48;
/** One request covers at most this many adjacent blocks (the API allows 4096 primes). */
const MAX_RUN_BLOCKS = 16;

export class PositionalPrimes {
  /**
   * @param {object} options
   * @param {number} options.n table size
   * @param {(start: number, count: number, known?: {position: number, prime: number}) => Promise<number[]>} options.fetchRange
   *        primes at 1-based positions start .. start + count - 1; `known` is a prime
   *        shortly before start, which lets the backend skip the expensive counting step
   * @param {(value: number) => Promise<{position: number, isPrime: boolean}>} [options.fetchPosition]
   *        how many primes are <= value, and whether it is one
   * @param {(position: number) => number} options.estimate approximate nth prime
   * @param {() => void} [options.onLoad] called whenever new primes arrive
   */
  constructor({ n, fetchRange, fetchPosition, estimate, onLoad = () => {} }) {
    this.n = n;
    this.fetchRange = fetchRange;
    this.fetchPosition = fetchPosition;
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

  async locate(value) {
    const { position, isPrime } = await this.fetchPosition(value);
    return { index: position - 1, exact: isPrime };
  }

  isLoading() {
    return this.pending.size > 0;
  }

  /**
   * Starts loading the blocks that cover indices first..last. Adjacent missing
   * blocks are fetched together in one request (one counting step instead of
   * many), and each request passes the last prime of the block before it, when
   * that is loaded, so the backend can sieve forward instead of counting.
   */
  request(first, last) {
    first = Math.max(0, first);
    last = Math.min(this.n - 1, last);
    let run = null;
    const flush = () => {
      if (run) this.loadRun(run.from, run.to);
      run = null;
    };
    for (let b = Math.floor(first / BLOCK_SIZE); b <= Math.floor(last / BLOCK_SIZE); b++) {
      const missing = !this.blocks.has(b) && !this.pending.has(b);
      if (!missing) {
        flush();
      } else if (run && run.to - run.from + 1 < MAX_RUN_BLOCKS) {
        run.to = b;
      } else {
        flush();
        if (this.pending.size >= MAX_PENDING_BLOCKS) return;
        run = { from: b, to: b };
      }
    }
    flush();
  }

  async loadRun(from, to) {
    for (let b = from; b <= to; b++) this.pending.add(b);
    const start = from * BLOCK_SIZE + 1;
    const count = Math.min((to - from + 1) * BLOCK_SIZE, this.n - from * BLOCK_SIZE);
    const before = this.blocks.get(from - 1);
    const known = before && { position: from * BLOCK_SIZE, prime: before.at(-1) };
    try {
      const primes = await this.fetchRange(start, count, known);
      for (let b = from; b <= to; b++) {
        this.blocks.set(b, primes.slice((b - from) * BLOCK_SIZE, (b - from + 1) * BLOCK_SIZE));
      }
      if (start + count - 1 === this.n) this.largest = primes.at(-1);
      this.evictOldBlocks();
    } catch {
      // Leave these blocks unloaded; the next request() will try again.
    } finally {
      for (let b = from; b <= to; b++) this.pending.delete(b);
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
