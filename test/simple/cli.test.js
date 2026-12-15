import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { run } from '../../src/simple/cli.js';

/** Runs the CLI with fake I/O and records what it printed. */
async function runWith(argv, answer = '') {
  const out = [];
  const err = [];
  const questions = [];
  const code = await run(argv, {
    ask: async (question) => {
      questions.push(question);
      return answer;
    },
    write: (text) => out.push(text),
    error: (text) => err.push(text),
  });
  return { code, out, err, questions };
}

describe('cli', () => {
  it('prints the table for N given as an argument', async () => {
    const { code, out, questions } = await runWith(['3']);
    assert.equal(code, 0);
    assert.deepEqual(questions, []);
    assert.deepEqual(out, [
      '|   |  2 |  3 |  5 |',
      '| 2 |  4 |  6 | 10 |',
      '| 3 |  6 |  9 | 15 |',
      '| 5 | 10 | 15 | 25 |',
    ]);
  });

  it('asks for N when it is not given', async () => {
    const { code, out, questions } = await runWith([], '2');
    assert.equal(code, 0);
    assert.equal(questions.length, 1);
    assert.equal(out.length, 3);
  });

  it('uses the algorithm asked for', async () => {
    const trial = await runWith(['4', '--algorithm=trialDivision']);
    assert.equal(trial.out.at(-1), '| 7 | 14 | 21 | 35 | 49 |');

    const unknown = await runWith(['4', '--algorithm=magic']);
    assert.equal(unknown.code, 1);
    assert.match(unknown.err[0], /Unknown algorithm "magic"/);
  });

  it('reports invalid N with exit code 1', async () => {
    const { code, out, err } = await runWith(['zero']);
    assert.equal(code, 1);
    assert.deepEqual(out, []);
    assert.match(err[0], /whole number/);
  });

  it('reports unknown options with usage', async () => {
    const { code, err } = await runWith(['3', '--colour']);
    assert.equal(code, 1);
    assert.match(err[0], /Usage/);
  });

  it('prints usage for --help', async () => {
    const { code, out } = await runWith(['--help']);
    assert.equal(code, 0);
    assert.match(out[0], /Usage/);
  });

  it('runs as a real command', async () => {
    const script = fileURLToPath(new URL('../../src/simple/cli.js', import.meta.url));
    const command = (args, typed = '') => {
      const running = promisify(execFile)(process.execPath, [script, ...args]);
      running.child.stdin.end(typed);
      return running;
    };
    assert.equal((await command(['3'])).stdout.split('\n')[3], '| 5 | 10 | 15 | 25 |');
    assert.match((await command([], '2\n')).stdout, /\| 3 \| 6 \| 9 \|/);
    await assert.rejects(command(['0']), (failure) => failure.code === 1 && /at least 1/.test(failure.stderr));
  });
});
