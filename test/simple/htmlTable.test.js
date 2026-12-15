import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { htmlTable } from '../../src/simple/htmlTable.js';
import { formatTable } from '../../src/simple/formatTable.js';
import { generatePrimes } from '../../src/simple/index.js';

describe('htmlTable', () => {
  it('builds the table for N = 1', () => {
    assert.equal(
      htmlTable([2]),
      '<thead><tr><td></td><th scope="col">2</th></tr></thead>' +
        '<tbody><tr><th scope="row">2</th><td class="square">4</td></tr></tbody>',
    );
  });

  it('is an N+1 by N+1 grid with the same numbers as the console table', () => {
    const primes = generatePrimes(10);
    const rows = htmlTable(primes).split('</tr>').slice(0, -1);
    const cells = rows.map((row) => [...row.matchAll(/<t[hd][^>]*>(\d*)<\/t[hd]>/g)].map((m) => m[1]));
    const printed = formatTable(primes).split('\n').map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()));
    assert.equal(cells.length, 11);
    assert.deepEqual(cells, printed);
  });

  it('marks only the diagonal', () => {
    assert.equal(htmlTable(generatePrimes(10)).match(/class="square"/g).length, 10);
  });
});
