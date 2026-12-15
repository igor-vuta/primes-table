import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/server/app.js';
import { parseOptions, parsePositionOptions, parseRangeOptions } from '../src/parseOptions.js';
import { MAX_LISTED_N as MAX_N, MAX_RANGE_COUNT, MAX_TABLE_N } from '../src/primes/limits.js';

describe('parseOptions', () => {
  const parse = (query) => parseOptions(new URLSearchParams(query));

  it('accepts a whole number and fills in defaults', () => {
    assert.deepEqual(parse('n=10'), { options: { n: 10, mode: 'first', algorithm: 'sieve' } });
    assert.deepEqual(parse('n= 7 '), { options: { n: 7, mode: 'first', algorithm: 'sieve' } });
  });

  it('accepts mode and algorithm', () => {
    assert.deepEqual(parse('n=5&mode=random&algorithm=trialDivision'), {
      options: { n: 5, mode: 'random', algorithm: 'trialDivision' },
    });
  });

  it('rejects missing, non-numeric, fractional and negative N', () => {
    for (const query of ['', 'n=', 'n=abc', 'n=2.5', 'n=-3', 'n=1e3']) {
      assert.match(parse(query).error, /whole number/, query);
    }
  });

  it('rejects N outside 1..MAX_N', () => {
    assert.match(parse('n=0').error, /at least 1/);
    assert.match(parse(`n=${MAX_N + 1}`).error, /at most/);
    assert.ok(parse(`n=${MAX_N}`).options);
  });

  it('rejects unknown mode and algorithm', () => {
    assert.match(parse('n=3&mode=nope').error, /mode must be/);
    assert.match(parse('n=3&algorithm=nope').error, /algorithm must be/);
    assert.match(parse('n=3&algorithm=constructor').error, /algorithm must be/);
  });
});

describe('parseRangeOptions', () => {
  const parse = (query) => parseRangeOptions(new URLSearchParams(query));

  it('accepts a start position and count', () => {
    assert.deepEqual(parse('start=1000000000&count=256'), { options: { start: 1e9, count: 256 } });
  });

  it('rejects bad or out-of-range values', () => {
    assert.match(parse('count=5').error, /start must be a whole number/);
    assert.match(parse('start=0&count=5').error, /start must be at least 1/);
    assert.match(parse('start=5').error, /count must be a whole number/);
    assert.match(parse(`start=1&count=${MAX_RANGE_COUNT + 1}`).error, /count must be at most/);
    assert.match(parse(`start=${MAX_TABLE_N}&count=2`).error, /start \+ count - 1/);
    assert.ok(parse(`start=${MAX_TABLE_N}&count=1`).options);
  });

  it('accepts an optional known prime before start', () => {
    assert.deepEqual(parse('start=300&count=2&knownPosition=256&knownPrime=1619'), {
      options: { start: 300, count: 2, known: { position: 256, prime: 1619 } },
    });
    assert.match(parse('start=300&count=2&knownPosition=300&knownPrime=1619').error, /knownPosition must be at most 299/);
    assert.match(parse('start=300&count=2&knownPosition=256').error, /knownPrime must be a whole number/);
    assert.match(parse('start=300&count=2&knownPrime=1619').error, /knownPosition must be a whole number/);
  });
});

describe('web server', () => {
  let server;
  let baseUrl;
  let publicDir;

  before(async () => {
    publicDir = await mkdtemp(join(tmpdir(), 'primes-public-'));
    await writeFile(join(publicDir, 'index.html'), '<h1>Primes</h1>');
    await writeFile(join(publicDir, 'notes.txt'), 'not served');
    server = createApp({ publicDir });
    await new Promise((done) => server.listen(0, done));
    baseUrl = `http://localhost:${server.address().port}`;
  });

  after(async () => {
    await new Promise((done) => server.close(done));
    await rm(publicDir, { recursive: true, force: true });
  });

  it('returns the first N primes as JSON', async () => {
    const res = await fetch(`${baseUrl}/api/primes?n=3`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /application\/json/);
    const body = await res.json();
    assert.deepEqual(body.primes, [2, 3, 5]);
    assert.equal(body.mode, 'first');
    assert.equal(typeof body.elapsedMs, 'number');
  });

  it('returns random distinct primes in random mode', async () => {
    const body = await (await fetch(`${baseUrl}/api/primes?n=20&mode=random`)).json();
    assert.equal(body.primes.length, 20);
    assert.equal(new Set(body.primes).size, 20);
  });

  it('returns primes by position for huge tables', async () => {
    const res = await fetch(`${baseUrl}/api/primes/range?start=999999999&count=2`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body.primes, [22_801_763_477, 22_801_763_489]);
    assert.equal(body.start, 999_999_999);
  });

  it('finds the position of a prime', async () => {
    const find = async (value) => (await fetch(`${baseUrl}/api/primes/position?value=${value}`)).json();
    const prime = await find(22_801_763_489);
    assert.deepEqual([prime.position, prime.isPrime], [1_000_000_000, true]);
    const between = await find(15);
    assert.deepEqual([between.position, between.isPrime], [6, false]);
  });

  it('answers 400 for a number that cannot be looked up', async () => {
    assert.equal((await fetch(`${baseUrl}/api/primes/position?value=x`)).status, 400);
    assert.match(parsePositionOptions(new URLSearchParams('value=1e99')).error, /whole number/);
    assert.match(parsePositionOptions(new URLSearchParams('value=99999999999999')).error, /at most/);
  });

  it('answers 400 for a bad range', async () => {
    assert.equal((await fetch(`${baseUrl}/api/primes/range?start=x&count=1`)).status, 400);
  });

  it('serves the table formatter at /table/ for the code section', async () => {
    const res = await fetch(`${baseUrl}/table/formatTable.js`);
    assert.equal(res.status, 200);
    assert.match(await res.text(), /export function\* formatTableLines/);
    assert.equal((await fetch(`${baseUrl}/table/../server/app.js`)).status, 404);
  });

  it('serves the prime modules at /primes/ for the browser', async () => {
    const res = await fetch(`${baseUrl}/primes/index.js`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /javascript/);
    assert.match(await res.text(), /export const ALGORITHMS/);
    assert.equal((await fetch(`${baseUrl}/primes/../server/app.js`)).status, 404);
    assert.equal((await fetch(`${baseUrl}/primes/%2E%2E%2Fserver%2Fapp.js`)).status, 404);
  });

  it('answers 400 with a message for bad input', async () => {
    const res = await fetch(`${baseUrl}/api/primes?n=zero`);
    assert.equal(res.status, 400);
    assert.match((await res.json()).error, /whole number/);
  });

  it('answers 405 for methods other than GET', async () => {
    const res = await fetch(`${baseUrl}/api/primes?n=3`, { method: 'POST' });
    assert.equal(res.status, 405);
  });

  it('serves index.html at /', async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /text\/html/);
    assert.equal(await res.text(), '<h1>Primes</h1>');
  });

  it('answers 404 for missing files and unknown file types', async () => {
    assert.equal((await fetch(`${baseUrl}/missing.js`)).status, 404);
    assert.equal((await fetch(`${baseUrl}/notes.txt`)).status, 404);
  });

  it('refuses paths that escape the public folder', async () => {
    assert.equal((await fetch(`${baseUrl}/..%2Fpackage.json`)).status, 404);
    assert.equal((await fetch(`${baseUrl}/%2E%2E/%2E%2E/etc/hosts.html`)).status, 404);
  });

  it('answers 400 for a malformed URL instead of crashing', async () => {
    assert.equal((await fetch(`${baseUrl}/%E0%A4%A.js`)).status, 400);
  });
});
