import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseN, shortN } from '../../public/deep-page/parseN.js';

describe('parseN', () => {
  it('reads plain and separated whole numbers', () => {
    assert.equal(parseN('10'), 10);
    assert.equal(parseN(' 10,000 '), 10_000);
    assert.equal(parseN('1_000_000'), 1_000_000);
    assert.equal(parseN('1 000'), 1000);
  });

  it('reads suffixes and scientific notation', () => {
    assert.equal(parseN('10k'), 10_000);
    assert.equal(parseN('2.5M'), 2_500_000);
    assert.equal(parseN('1B'), 1e9);
    assert.equal(parseN('1t'), 1e12);
    assert.equal(parseN('1e9'), 1e9);
    assert.equal(parseN('2.5e3'), 2500);
  });

  it('rejects anything that is not a whole number', () => {
    for (const bad of ['', 'abc', '2.5', '-3', '1.5e0', '10x', '1e', '1e20000', '1e16']) {
      assert.ok(Number.isNaN(parseN(bad)), `should reject "${bad}"`);
    }
  });
});

describe('shortN', () => {
  it('abbreviates round numbers', () => {
    assert.equal(shortN(3), '3');
    assert.equal(shortN(10_000), '10K');
    assert.equal(shortN(1_000_000), '1M');
    assert.equal(shortN(1e9), '1B');
    assert.equal(shortN(1e12), '1T');
    assert.equal(shortN(1500), '1500');
  });
});
