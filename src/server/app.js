import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { generatePrimes, locatePrime, primesFromPosition } from '../deep/index.js';
import { parseOptions, parsePositionOptions, parseRangeOptions } from '../deep/parseOptions.js';

const PUBLIC_DIR = fileURLToPath(new URL('../../public/', import.meta.url));
const SIMPLE_DIR = fileURLToPath(new URL('../simple/', import.meta.url));
const DEEP_DIR = fileURLToPath(new URL('../deep/', import.meta.url));

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
};

/**
 * The web app: serves the two pages in public/ and three JSON endpoints for the deep one.
 *
 *   GET /api/primes?n=10&mode=first&algorithm=sieve
 *   -> { n, mode, algorithm, elapsedMs, primes: [2, 3, 5, ...] }
 *
 *   GET /api/primes/range?start=1000000000&count=256
 *   -> { start, count, elapsedMs, primes: [22801763489, ...] }   (for huge tables)
 *
 *   GET /api/primes/position?value=22801763489
 *   -> { value, elapsedMs, position: 1000000000, isPrime: true }   (for searching them)
 *
 * Only primes are sent, never the N x N table: the browser multiplies cells
 * on demand, so responses stay O(N) (or O(count)) instead of O(N^2).
 *
 * src/simple and src/deep are also served, at /simple/ and /deep/: the pages
 * run the very same code in the browser, and show it.
 *
 * @param {object} [options]
 * @param {string} [options.publicDir] folder of static files to serve at /
 * @returns {import('node:http').Server}
 */
export function createApp({ publicDir = PUBLIC_DIR } = {}) {
  return createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return sendJson(res, 405, { error: 'Only GET is supported' });
    }
    if (url.pathname === '/api/primes') {
      return handleJson(res, parseOptions(url.searchParams), (options) => ({ primes: generatePrimes(options) }));
    }
    if (url.pathname === '/api/primes/range') {
      return handleJson(res, parseRangeOptions(url.searchParams), ({ start, count, known }) => ({
        primes: primesFromPosition(start, count, known),
      }));
    }
    if (url.pathname === '/api/primes/position') {
      return handleJson(res, parsePositionOptions(url.searchParams), ({ value }) => locatePrime(value));
    }
    if (url.pathname.startsWith('/simple/')) {
      return serveStatic(SIMPLE_DIR, url.pathname.slice('/simple'.length), res);
    }
    if (url.pathname.startsWith('/deep/')) {
      return serveStatic(DEEP_DIR, url.pathname.slice('/deep'.length), res);
    }
    return serveStatic(publicDir, url.pathname, res);
  });
}

/** Answers 400 for invalid input, otherwise runs `compute` and times it. */
function handleJson(res, { options, error }, compute) {
  if (error) return sendJson(res, 400, { error });
  const start = performance.now();
  const result = compute(options);
  const elapsedMs = Number((performance.now() - start).toFixed(3));
  return sendJson(res, 200, { ...options, elapsedMs, ...result });
}

async function serveStatic(publicDir, pathname, res) {
  const root = resolve(publicDir);
  let relativePath;
  try {
    relativePath = pathname === '/' ? 'index.html' : decodeURIComponent(pathname).slice(1);
  } catch {
    return sendJson(res, 400, { error: 'Malformed URL' });
  }
  const filePath = resolve(join(root, relativePath));

  // Refuse anything that resolves outside the public folder (e.g. /../package.json).
  const contentType = CONTENT_TYPES[extname(filePath)];
  if (!filePath.startsWith(root + sep) || !contentType) {
    return sendJson(res, 404, { error: 'Not found' });
  }

  try {
    const body = await readFile(filePath);
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(body);
  } catch {
    sendJson(res, 404, { error: 'Not found' });
  }
}

function sendJson(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}
