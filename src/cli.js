#!/usr/bin/env node
import { createInterface } from 'node:readline/promises';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { generatePrimes } from './primes/index.js';
import { parseOptions } from './parseOptions.js';
import { formatTableLines } from './table/formatTable.js';

const USAGE = `Usage: npm run cli -- [N] [--mode=first|random] [--algorithm=sieve|trialDivision]

Prints the multiplication table of N primes. Asks for N if it is not given.`;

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
        mode: { type: 'string' },
        algorithm: { type: 'string' },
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

  const n = positionals[0] ?? (await ask('Enter N (a whole number, at least 1): '));
  const params = new URLSearchParams({ n });
  if (values.mode) params.set('mode', values.mode);
  if (values.algorithm) params.set('algorithm', values.algorithm);

  const { options, error: message } = parseOptions(params);
  if (message) {
    error(message);
    return 1;
  }

  for (const line of formatTableLines(generatePrimes(options))) write(line);
  return 0;
}

/* c8 ignore start -- wiring to the real terminal, exercised by running the CLI */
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
/* c8 ignore stop */
