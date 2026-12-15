const SUFFIXES = { k: 1e3, m: 1e6, b: 1e9, t: 1e12 };

/**
 * Reads N as people type big numbers: "10", "10,000", "1_000_000", "1e9",
 * "2.5M", "1B", "1T". Returns NaN unless the result is a whole number.
 *
 * @param {string} text
 * @returns {number}
 */
export function parseN(text) {
  const s = String(text).trim().toLowerCase().replace(/[,_\s]/g, '');
  let value = NaN;
  const withSuffix = s.match(/^(\d+(?:\.\d+)?)([kmbt])?$/);
  if (withSuffix) {
    value = Number(withSuffix[1]) * (SUFFIXES[withSuffix[2]] ?? 1);
  } else if (/^\d+(?:\.\d+)?e\d+$/.test(s)) {
    value = Number(s);
  }
  const whole = Math.round(value);
  return Number.isSafeInteger(whole) && Math.abs(value - whole) < 1e-6 ? whole : NaN;
}

/** Short label for a preset: 10, 10K, 1M, 1B, 1T. */
export function shortN(n) {
  for (const [suffix, size] of [['T', 1e12], ['B', 1e9], ['M', 1e6], ['K', 1e3]]) {
    if (n >= size && n % size === 0) return `${n / size}${suffix}`;
  }
  return String(n);
}
