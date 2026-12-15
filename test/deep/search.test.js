import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { findCell, parseSearch } from '../../public/deep-page/search.js';
import { ListedPrimes, PositionalPrimes } from '../../public/deep-page/primeSource.js';
import { estimateNthPrime, locatePrime, primesFromPosition } from '../../src/deep/nthPrime.js';

describe('parseSearch', () => {
  it('reads one number or a row and a column', () => {
    assert.deepEqual(parseSearch('5'), [5]);
    assert.deepEqual(parseSearch('#5 x #8'), [5, 8]);
    assert.deepEqual(parseSearch('11×19'), [11, 19]);
    assert.deepEqual(parseSearch('1,000 * 1M'), [1000, 1_000_000]);
  });

  it('refuses anything else', () => {
    for (const text of ['', 'abc', '0', '5 x', '1 x 2 x 3', '2.5']) assert.equal(parseSearch(text), null, text);
  });
});

describe('findCell', () => {
  const source = new ListedPrimes([2, 3, 5, 7, 11, 13, 17, 19, 23, 29]);

  it('finds by index', async () => {
    assert.deepEqual(await findCell('5', 'index', source), { row: 4, col: 4, note: '' });
    assert.deepEqual(await findCell('5 x 8', 'index', source), { row: 4, col: 7, note: '' });
    assert.match((await findCell('11', 'index', source)).error, /1 to 10/);
  });

  it('finds by prime', async () => {
    assert.deepEqual(await findCell('11 x 19', 'prime', source), { row: 4, col: 7, note: '' });
    assert.match((await findCell('31', 'prime', source)).error, /past the last prime/);
  });

  it('goes to the closest prime and says so when the number is not in the table', async () => {
    const below = await findCell('15', 'prime', source);
    assert.deepEqual([below.row, below.col], [5, 5]);
    assert.match(below.note, /15 is not in the table.*below/);
    const above = await findCell('1', 'prime', source);
    assert.equal(above.row, 0);
    assert.match(above.note, /above/);
  });

  it('explains what to type when it cannot read the search', async () => {
    assert.match((await findCell('?', 'index', source)).error, /index/);
    assert.match((await findCell('?', 'prime', source)).error, /prime/);
  });

  it('finds a prime in a table too big to list', async () => {
    const huge = new PositionalPrimes({
      n: 1_000_000_000,
      estimate: estimateNthPrime,
      fetchRange: async (...args) => primesFromPosition(...args),
      fetchPosition: async (value) => locatePrime(value),
    });
    const found = await findCell('22,801,763,489', 'prime', huge);
    assert.equal(found.row, 999_999_999);
    assert.equal(found.note, '');
  });
});
