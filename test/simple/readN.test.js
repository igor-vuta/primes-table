import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readN } from '../../src/simple/readN.js';

describe('readN', () => {
  it('reads whole numbers, ignoring spaces around them', () => {
    assert.deepEqual(readN('1', 100), { n: 1 });
    assert.deepEqual(readN(' 10 ', 100), { n: 10 });
    assert.deepEqual(readN('100', 100), { n: 100 });
  });

  it('refuses anything that is not a whole number', () => {
    for (const text of ['', 'ten', '2.5', '-3', '1e3']) assert.match(readN(text, 100).error, /whole number/, text);
  });

  it('refuses numbers outside 1 to max', () => {
    assert.match(readN('0', 100).error, /at least 1/);
    assert.match(readN('10001', 10_000).error, /at most 10,000/);
  });
});
