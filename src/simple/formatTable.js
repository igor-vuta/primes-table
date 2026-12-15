/**
 * Formats the multiplication table of `primes` as text, one line per row:
 *
 *   |   |  2 |  3 |  5 |
 *   | 2 |  4 |  6 | 10 |
 *   | 3 |  6 |  9 | 15 |
 *   | 5 | 10 | 15 | 25 |
 *
 * Each column is right-aligned to its own widest number. The widest number in
 * column j is always its last row (largest prime x primes[j]) because primes
 * come sorted, so widths are computed in O(N) without scanning the table.
 *
 * Yields one line at a time, so printing a large table never holds all N^2
 * cells in memory at once.
 *
 * @param {number[]} primes ascending
 * @returns {Generator<string>}
 */
export function* formatTableLines(primes) {
  if (primes.length === 0) return;
  const largest = primes.at(-1);
  const headerWidth = String(largest).length;
  const widths = primes.map((p) => String(largest * p).length);

  const line = (label, cells) =>
    `| ${label.padStart(headerWidth)} | ${cells.map((cell, j) => cell.padStart(widths[j])).join(' | ')} |`;

  yield line('', primes.map(String));
  for (const rowPrime of primes) {
    yield line(String(rowPrime), primes.map((p) => String(rowPrime * p)));
  }
}

/** The whole table as one string. Convenient for small N and for tests. */
export function formatTable(primes) {
  return [...formatTableLines(primes)].join('\n');
}
