import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { generatePrimes } from '../primes/index.js';
import { parsePrimesQuery } from './parsePrimesQuery.js';

const PUBLIC_DIR = fileURLToPath(new URL('../../public/', import.meta.url));

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
};

/**
 * The web app: serves the page in public/ and one JSON endpoint.
 *
 *   GET /api/primes?n=10&mode=first&algorithm=sieve
 *   -> { n, mode, algorithm, elapsedMs, primes: [2, 3, 5, ...] }
 *
 * Only the N primes are sent, never the N x N table: the browser multiplies
 * cells on demand, so the response stays O(N) instead of O(N^2).
 *
 * @param {object} [options]
 * @param {string} [options.publicDir] folder of static files to serve
 * @returns {import('node:http').Server}
 */
export function createApp({ publicDir = PUBLIC_DIR } = {}) {
  return createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return sendJson(res, 405, { error: 'Only GET is supported' });
    }
    if (url.pathname === '/api/primes') {
      return handlePrimes(url.searchParams, res);
    }
    return serveStatic(publicDir, url.pathname, res);
  });
}

function handlePrimes(params, res) {
  const { options, error } = parsePrimesQuery(params);
  if (error) return sendJson(res, 400, { error });

  const start = performance.now();
  const primes = generatePrimes(options);
  const elapsedMs = Number((performance.now() - start).toFixed(3));
  return sendJson(res, 200, { ...options, elapsedMs, primes });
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
