#!/usr/bin/env node
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { ALGORITHMS, generatePrimes } from './index.js';
import { formatTableLines } from './formatTable.js';
import { readN } from './readN.js';

/** A table of 10,000 x 10,000 is already 100 million cells of text. */
const MAX_N = 10_000;

const USAGE = `Usage: npm run cli -- [N] [--algorithm=${Object.keys(ALGORITHMS).join('|')}]

Prints the multiplication table of the first N primes. Asks for N if it is not given.`;

/**
 * Runs the console version. I/O is injected so it can be tested without a terminal.
 *
 * @param {string[]} argv arguments after the script name
 * @param {object} io
 * @param {(question: string) => Promise<string>} io.ask reads a line from the user
 * @param {(text: string) => void} io.write prints to standard output
 * @param {(text: string) => void} io.error prints to standard error
 * @returns {Promise<number>} exit code
 */
export async function run(argv, { ask, write, error }) {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        algorithm: { type: 'string', default: 'sieve' },
        help: { type: 'boolean', short: 'h' },
      },
    });
  } catch (err) {
    error(`${err.message}\n\n${USAGE}`);
    return 1;
  }

  const { values, positionals } = parsed;
  if (values.help) {
    write(USAGE);
    return 0;
  }

  const { n, error: problem } = readN(
    positionals[0] ?? (await ask('Enter N (a whole number, at least 1): ')),
    MAX_N,
  );
  if (problem) {
    error(problem);
    return 1;
  }
  if (!Object.hasOwn(ALGORITHMS, values.algorithm)) {
    error(`Unknown algorithm "${values.algorithm}"\n\n${USAGE}`);
    return 1;
  }

  for (const line of formatTableLines(generatePrimes(n, values.algorithm))) write(line);
  return 0;
}

// Wiring to the real terminal.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  const code = await run(process.argv.slice(2), {
    ask: (question) => terminal.question(question),
    write: (text) => process.stdout.write(`${text}\n`),
    error: (text) => process.stderr.write(`${text}\n`),
  });
  terminal.close();
  process.exitCode = code;
}
