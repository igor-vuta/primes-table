/**
 * Two interchangeable ways to compute primes for the page. Both expose:
 *   list({ n, mode, algorithm }) -> Promise<{ primes, elapsedMs, ... }>
 *   range(start, count, known?)  -> Promise<{ primes, elapsedMs, ... }>
 *     (known = { position, prime }: a prime before start, so no counting is needed)
 *   position(value)              -> Promise<{ position, isPrime, ... }>
 *
 * - The Node API, when the page is served by `npm start`.
 * - A Web Worker running the same code in the browser, when the page is
 *   static (GitHub Pages).
 */

/** Uses the Node server's JSON API. URLs are relative so a sub-path works too. */
export function createApiBackend() {
  const get = async (path, params) => {
    const res = await fetch(`${path}?${new URLSearchParams(params)}`);
    const body = await res.json();
    if (!res.ok) throw new Error(body.error);
    return body;
  };
  return {
    name: 'Node.js server',
    list: (options) => get('api/primes', options),
    range: (start, count, known) =>
      get('api/primes/range', {
        start,
        count,
        ...(known && { knownPosition: known.position, knownPrime: known.prime }),
      }),
    position: (value) => get('api/primes/position', { value }),
  };
}

/** Runs the prime code in a background thread in the browser. */
export function createWorkerBackend() {
  const worker = new Worker(new URL('./primeWorker.js', import.meta.url), { type: 'module' });
  const waiting = new Map();
  let nextId = 0;

  worker.addEventListener('message', ({ data: { id, result, error } }) => {
    const { resolve, reject } = waiting.get(id);
    waiting.delete(id);
    if (error) reject(new Error(error));
    else resolve(result);
  });

  const call = (kind, options) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      waiting.set(id, { resolve, reject });
      worker.postMessage({ id, kind, options });
    });

  return {
    name: 'your browser (Web Worker)',
    list: (options) => call('list', options),
    range: (start, count, known) => call('range', { start, count, known }),
    position: (value) => call('position', { value }),
  };
}

/** Prefers the Node API if this page was served by it, otherwise the worker. */
export async function detectBackend() {
  try {
    const res = await fetch('api/primes?n=1');
    if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
      return createApiBackend();
    }
  } catch {
    // No server: fall through to the worker.
  }
  return createWorkerBackend();
}
