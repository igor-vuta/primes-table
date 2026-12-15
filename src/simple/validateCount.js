/**
 * Throws unless `n` is a whole number of at least 1.
 * Shared by every prime generator so they all reject bad input the same way.
 *
 * @param {number} n
 */
export function validateCount(n) {
  if (!Number.isSafeInteger(n) || n < 1) {
    throw new RangeError(`N must be a whole number of at least 1, got ${n}`);
  }
}
