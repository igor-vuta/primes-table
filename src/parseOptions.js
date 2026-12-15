import { ALGORITHMS, MODES } from './primes/index.js';
import { MAX_LISTED_N, MAX_RANGE_COUNT, MAX_TABLE_N } from './primes/limits.js';

/**
 * Input validation shared by the web API and the CLI. Each parser returns
 * { options } on success or { error } with a message for the user.
 */

/** Reads a whole number in [min, max] from params; returns { value } or { error }. */
function parseWholeNumber(params, name, label, min, max) {
  const raw = (params.get(name) ?? '').trim();
  if (!/^\d+$/.test(raw)) return { error: `${label} must be a whole number, for example 10` };
  const value = Number(raw);
  if (value < min) return { error: `${label} must be at least ${min}` };
  if (value > max) return { error: `${label} must be at most ${max.toLocaleString('en-US')}` };
  return { value };
}

/**
 * For listing all N primes: ?n=10&mode=first&algorithm=sieve
 * @param {URLSearchParams} params
 */
export function parseOptions(params) {
  const n = parseWholeNumber(params, 'n', 'N', 1, MAX_LISTED_N);
  if (n.error) return n;

  const mode = params.get('mode') ?? 'first';
  if (!MODES.includes(mode)) {
    return { error: `mode must be one of: ${MODES.join(', ')}` };
  }

  const algorithm = params.get('algorithm') ?? 'sieve';
  if (!Object.hasOwn(ALGORITHMS, algorithm)) {
    return { error: `algorithm must be one of: ${Object.keys(ALGORITHMS).join(', ')}` };
  }

  return { options: { n: n.value, mode, algorithm } };
}

/**
 * For primes by position, used by huge tables: ?start=1000000000&count=256
 * @param {URLSearchParams} params
 */
export function parseRangeOptions(params) {
  const start = parseWholeNumber(params, 'start', 'start', 1, MAX_TABLE_N);
  if (start.error) return start;
  const count = parseWholeNumber(params, 'count', 'count', 1, MAX_RANGE_COUNT);
  if (count.error) return count;
  if (start.value + count.value - 1 > MAX_TABLE_N) {
    return { error: `start + count - 1 must be at most ${MAX_TABLE_N.toLocaleString('en-US')}` };
  }
  return { options: { start: start.value, count: count.value } };
}
