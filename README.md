# Primes Table

Takes N and prints the multiplication table of the first N primes.

**Try it:** https://igor-vuta.github.io/primes-table/

```
$ npm run cli -- 3
|   |  2 |  3 |  5 |
| 2 |  4 |  6 | 10 |
| 3 |  6 |  9 | 15 |
| 5 | 10 | 15 | 25 |
```

The solution comes in two parts:

| | Simple | Deep |
|---|---|---|
| Code | [`src/simple`](src/simple): ten small files | [`src/deep`](src/deep), [`src/server`](src/server), [`public/deep-page`](public/deep-page) |
| What it does | Console table and web page for the first N primes | N up to 10¹² (a trillion), zoom, search, random primes |
| Largest N | 100 on the page, 10,000 in the console | 10¹² |

**The simple part is the answer to the exercise** and works without the rest. The page opens in
it, and one button switches to deep mode, which builds on the same sieve.

## How to run it

Needs Node.js 20 or newer. No `npm install` is needed: there are no dependencies.

```bash
npm run cli -- 10         # console table
npm start                 # web page at http://localhost:3000
npm test                  # all 161 tests
npm run coverage:simple   # tests of the simple part; fails below 100% coverage
npm run coverage          # coverage of everything in src/
```

## The simple part

### Primes: Sieve of Eratosthenes

[`src/simple/sieveOfEratosthenes.js`](src/simple/sieveOfEratosthenes.js)

Write down the numbers up to a limit, cross out the multiples of each prime, and what is left is
prime. Only odd numbers are stored, and crossing out starts at p², since smaller multiples are
already gone. The limit for the Nth prime comes from Rosser's theorem, so the sieve runs once.

```js
export function primesUpTo(limit, maxCount = Infinity) {
  if (limit < 2 || maxCount < 1) return [];

  // isComposite[i] describes the odd number 2i + 1
  const lastIndex = Math.floor((limit - 1) / 2);
  const isComposite = new Uint8Array(lastIndex + 1);

  for (let i = 1; ; i++) {
    const p = 2 * i + 1;
    if (p * p > limit) break;
    if (isComposite[i]) continue;
    for (let multiple = p * p; multiple <= limit; multiple += 2 * p) {
      isComposite[(multiple - 1) / 2] = 1;
    }
  }

  const primes = [2];
  for (let i = 1; i <= lastIndex && primes.length < maxCount; i++) {
    if (!isComposite[i]) primes.push(2 * i + 1);
  }
  return primes;
}

// The nth prime is below n(ln n + ln ln n) for n >= 6
export function firstNPrimes(n) {
  return primesUpTo(upperBoundForNthPrime(n), n);
}
```

10,000 primes take about 0.3 ms; a million take about 30 ms.

### Swapping the algorithm

[`src/simple/index.js`](src/simple/index.js)

Every algorithm is a function `(n) => first n primes`. They sit in one registry, which the
CLI (`--algorithm=trialDivision`), both pages and the API all read. A new algorithm is one new
file and one line here, plus a button on the page if it should be offered there.

```js
export const ALGORITHMS = Object.freeze({ sieve, trialDivision });
```

Trial division is the second algorithm. The tests also use it to check the sieve.

### The table

[`src/simple/formatTable.js`](src/simple/formatTable.js)

Each column is as wide as its largest number. That is always the last row, because the primes
are sorted. Lines are produced one at a time, so the table is never held in memory.

```js
export function* formatTableLines(primes) {
  if (primes.length === 0) return;
  const largest = primes.at(-1);
  const headerWidth = String(largest).length;
  const widths = primes.map((p) => String(largest * p).length);

  const line = (label, cells) =>
    `| ${label.padStart(headerWidth)} | ${cells.map((cell, j) => cell.padStart(widths[j])).join(' | ')} |`;

  yield line('', primes.map(String));
  for (const rowPrime of primes) {
    yield line(String(rowPrime), primes.map((p) => String(rowPrime * p)));
  }
}
```

The web page uses [`htmlTable.js`](src/simple/htmlTable.js), the same grid as an HTML table.

## The deep part

- **The table is never stored.** A cell is just `p[row] × p[col]`, and only the cells on screen
  are drawn on a `<canvas>`. Zoomed far out, each pixel is coloured by the product under it.
- **Above a million**, listing every prime stops being practical, so the page asks for the primes
  at the positions on screen:
  1. Count the primes below a point with π(x) ([`countPrimes.js`](src/deep/countPrimes.js),
     Lucy Hedgehog's method).
  2. Sieve the short window after it ([`segmentedSieve.js`](src/deep/segmentedSieve.js)).

  The 10⁹-th prime takes ~70 ms; the 10¹²-th takes ~10 s.
- **Search** by index (`5`, or row and column `5 x 8`) or by prime (`11`, or `11 x 19`). Finding a
  prime's index is the same π(x) count. **Full screen** gives the table the whole window.
- **Products past 2⁵³** use `BigInt`, so they stay exact.
- **On GitHub Pages there is no server.** The same prime code runs in a Web Worker in the browser.
  With `npm start`, the Node.js server computes instead.

## Tests

- 161 tests on Node's built-in runner.
- **Simple part: 100% of lines, branches and functions.** CI fails if that drops.
- Deep part: the prime and server code is at 98% of lines or more. The drawing and clicking code
  (`app.js`, `renderer.js`) has no unit tests.
- Both pages were checked by hand in Chrome and in Safari on an iPhone simulator.
- The sieve is checked against trial division and against published values (π(10¹⁰), the
  10⁹-th prime), plus the exact output for N = 3.
- [`test/simple/performance.test.js`](test/simple/performance.test.js) fails if generating primes gets slow.
- CI runs them on Node 20 and 24.

## What I'm pleased with

- The simple part is small and plain: one sieve, one formatter, one registry, fully tested.
- Deep mode is added on top without changing it.
- Huge N works without storing the table or the primes, only what is on screen.
- The same prime code runs in the CLI, the server and the browser.

## What I'd do with more time

- A faster π(x) (Meissel–Lehmer), so jumps at 10¹² take under a second.
- Browser tests (Playwright) for the page.
- An accessible HTML view of the cells around the cursor, since a canvas is invisible to screen readers.
