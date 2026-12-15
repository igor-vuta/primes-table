import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatTable, formatTableLines } from '../../src/simple/formatTable.js';

describe('formatTable', () => {
  it('matches the expected table for N = 3', () => {
    assert.equal(
      formatTable([2, 3, 5]),
      [
        '|   |  2 |  3 |  5 |',
        '| 2 |  4 |  6 | 10 |',
        '| 3 |  6 |  9 | 15 |',
        '| 5 | 10 | 15 | 25 |',
      ].join('\n'),
    );
  });

  it('produces an N+1 x N+1 grid', () => {
    const lines = formatTable([2, 3, 5, 7, 11, 13, 17, 19, 23, 29]).split('\n');
    assert.equal(lines.length, 11);
    for (const line of lines) assert.equal(line.split('|').length - 2, 11);
  });

  it('right-aligns each column to its widest number', () => {
    const lines = formatTable([2, 3, 5, 7, 11]).split('\n');
    assert.equal(lines[0], '|    |  2 |  3 |  5 |  7 |  11 |');
    assert.equal(lines.at(-1), '| 11 | 22 | 33 | 55 | 77 | 121 |');
    assert.equal(new Set(lines.map((line) => line.length)).size, 1, 'all lines equally long');
  });

  it('handles N = 1', () => {
    assert.equal(formatTable([2]), '|   | 2 |\n| 2 | 4 |');
  });

  it('returns nothing for an empty list', () => {
    assert.equal(formatTable([]), '');
  });

  it('yields lines lazily', () => {
    const lines = formatTableLines([2, 3]);
    assert.equal(lines.next().value, '|   | 2 | 3 |');
  });
});
