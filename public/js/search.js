import { parseN } from './parseN.js';

/**
 * Finding a cell of the table. A search names one prime, or a row and a column:
 *   by index: "5" is the 5th prime's square, "5 x 8" is row 5, column 8;
 *   by prime: "11" is 11 squared, "11 x 19" is the cell 11 x 19.
 *
 * No DOM access here, so it is unit-tested in Node.
 */

/**
 * Splits a search into its one or two numbers.
 * @param {string} text
 * @returns {number[] | null} one or two whole numbers >= 1, or null if it can't be read
 */
export function parseSearch(text) {
  const parts = text.split(/[x×*]/i);
  if (parts.length > 2) return null;
  const numbers = parts.map((part) => parseN(part.replace('#', '')));
  return numbers.every((n) => n >= 1) ? numbers : null;
}

const fmt = (n) => n.toLocaleString('en-US');

/**
 * The cell a search points to, plus a note for the user when it is not an exact hit.
 *
 * @param {string} text what the user typed
 * @param {'index' | 'prime'} by
 * @param {{ n: number, largest: number, locate: (value: number) => Promise<{index: number, exact: boolean}> }} source
 * @returns {Promise<{ row: number, col: number, note: string } | { error: string }>}
 */
export async function findCell(text, by, source) {
  const numbers = parseSearch(text);
  if (!numbers) {
    return { error: by === 'index' ? 'Type an index like 5, or a row and column like 5 x 8' : 'Type a prime like 11, or two like 11 x 19' };
  }

  if (by === 'index') {
    if (numbers.some((k) => k > source.n)) return { error: `Indexes in this table go from 1 to ${fmt(source.n)}` };
    const [row, col = row] = numbers.map((k) => k - 1);
    return { row, col, note: '' };
  }

  const cells = [];
  const notes = [];
  for (const value of numbers) {
    // `largest` may still be an estimate, so leave it a little room.
    const found = value <= source.largest * 1.001 ? await source.locate(value) : { index: source.n };
    if (found.index >= source.n) return { error: `${fmt(value)} is past the last prime in this table` };
    if (!found.exact) notes.push(`${fmt(value)} is not in the table, so this is the closest prime ${found.index < 0 ? 'above' : 'below'} it`);
    cells.push(Math.max(found.index, 0));
  }
  const [row, col = row] = cells;
  return { row, col, note: notes.join('. ') };
}
