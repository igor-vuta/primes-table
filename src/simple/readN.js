/**
 * Reads N as typed by the user, in the console or on the page.
 *
 * @param {string} text
 * @param {number} max the largest N allowed
 * @returns {{ n: number } | { error: string }}
 */
export function readN(text, max) {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return { error: 'N must be a whole number, for example 10' };
  const n = Number(trimmed);
  if (n < 1) return { error: 'N must be at least 1' };
  if (n > max) return { error: `N must be at most ${max.toLocaleString('en-US')}` };
  return { n };
}
