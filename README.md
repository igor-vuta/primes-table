# Primes Table

Takes a whole number **N** and outputs the multiplication table of the first N prime numbers,
as an (N+1) × (N+1) grid. There are two front ends that share one core:

- an **interactive web page** that zooms smoothly from a single cell to the whole table,
  even for N = 1,000,000 (a trillion cells);
- a **console** version that prints the table in plain text.

```
|   |  2 |  3 |  5 |
| 2 |  4 |  6 | 10 |
| 3 |  6 |  9 | 15 |
| 5 | 10 | 15 | 25 |
```

Plain JavaScript on Node.js, with **no dependencies**. The prime generation is written from scratch.

## How to run it

Requires Node.js 20 or newer (`.nvmrc` pins 24).

```bash
git clone <this repo> && cd primes-table
```

**Web page**

```bash
npm start
```

Then open http://localhost:3000, enter N and press **Generate**. Scroll to zoom, drag (or use the
arrow keys) to move, press **Fit** to see the whole table. Hover a cell to see its product.
The cell's mirror image across the diagonal is outlined in amber.

**Console**

```bash
npm run cli -- 10
```

You can also run `npm run cli` without N, and it asks for one.
Options: `--mode=random` picks N distinct random primes instead of the first N;
`--algorithm=trialDivision` swaps in the second algorithm.

**Tests and coverage**

```bash
npm test
```

```bash
npm run coverage
```

**API**

`GET /api/primes?n=10&mode=first&algorithm=sieve` returns
`{ n, mode, algorithm, elapsedMs, primes: [2, 3, 5, …] }`. Invalid input gives a 400 with an error message.

## How it works

### Generating primes: the Sieve of Eratosthenes

[`src/primes/sieveOfEratosthenes.js`](src/primes/sieveOfEratosthenes.js)

Instead of testing numbers one by one, the sieve generates every prime up to a limit in one pass:
for each prime p, cross out its multiples, and whatever is left is prime. That is O(L log log L)
work for a limit L.

- **How far to sieve.** To get the *first N* primes we need a limit that is guaranteed to reach
  the Nth prime. Rosser's theorem gives one: for N ≥ 6 the Nth prime is below
  N(ln N + ln ln N). So the sieve is sized exactly once, with no guessing and no re-sieving.
- **Odd numbers only.** 2 is the only even prime, so the sieve stores only odd numbers.
  That halves the memory and the work.
- **Start at p².** Smaller multiples of p were already crossed out by smaller primes.
- **`Uint8Array`.** One byte per odd number, in compact typed memory.

On an Apple M3: 10,000 primes in ~0.3 ms, 100,000 in ~5 ms, 1,000,000 in ~30 ms.
`test/performance.test.js` checks this with generous time limits.

[`src/primes/trialDivision.js`](src/primes/trialDivision.js) is a second, simpler algorithm.
It tests each odd candidate against the known primes up to its square root.
The tests use it as an independent check that the sieve is correct. It also shows that algorithms
are pluggable.

### Plugging in another algorithm

Every algorithm has the same shape, `(n) => the first n primes`. They are listed in one registry
in [`src/primes/index.js`](src/primes/index.js):

```js
export const ALGORITHMS = Object.freeze({
  sieve: sieveOfEratosthenes,
  trialDivision,
});
```

To add a new algorithm (say a Sieve of Atkin), write one module and add one line here. The web
page, API, CLI and the "every algorithm agrees" test all pick it up.

### The table is never stored

At N = 10,000 the table has 100 million cells. The products need more than 32 bits, so storing
them would take ~800 MB, and still ~400 MB using the symmetry. Instead, the N primes *are* the
table: any cell is `primes[row] × primes[col]`, one multiplication.

- The **API** sends only the N primes, O(N), never the N² table.
- The **web page** draws on a `<canvas>` and computes only the cells on screen.
  Zoomed in, each visible cell is a rectangle with its number. Zoomed out below a few pixels per cell,
  each screen pixel is coloured by the cell under it. The work per frame depends on the screen size,
  not on N.
- The **console** version yields one line at a time, so printing a large table never holds it all
  in memory. Column widths are computed in O(N): primes are sorted, so the widest number in a column
  is always in its last row.

The table is **symmetric** (a × b = b × a). The page makes that visible by outlining the
hovered cell's mirror image and highlighting the diagonal of squares. Colours use a square-root
scale. It spreads the values out and shows the curved bands of equal products
(the hyperbolas a × b = constant).

All products stay exact: even at N = 1,000,000 the largest is about 2.4 × 10¹⁴, well below
JavaScript's safe-integer limit of 9 × 10¹⁵.

### Project layout

```
src/
  primes/              prime generation: sieve, trial division, random selection, registry
  parseOptions.js      input validation shared by the server and the CLI
  server/              HTTP server (node:http) and /api/primes
  table/formatTable.js plain-text table
  cli.js               console front end
public/
  js/viewport.js       pure zoom/pan/visibility/colour maths (unit-tested)
  js/renderer.js       canvas drawing
  js/app.js            page wiring: form, mouse, keyboard
test/                  node:test suites, one per module
```

### Random mode

The brief asks for "N prime numbers". Its example (2, 3, 5) shows the first N, which is the
default. As an extra, `mode=random` picks N **distinct** random primes up to 10 million:
the sieve generates all 664,579 candidates, then a partial Fisher–Yates shuffle picks N of them
without repeats in O(N).

## What I'm pleased with

- **Speed at scale.** The sieve generates a million primes in ~30 ms. The page stays smooth at
  any N because it never builds the table.
- **One core, several front ends.** The prime code knows nothing about HTTP, canvas or the
  console. Adding an algorithm, a mode or a front end touches one place.
- **Tests.** 76 tests and 100% line coverage of the Node code, with no test dependencies.
  They include cross-checking the sieve against trial division up to N = 20,000 and checking
  the formula bound for every N up to 2,000.
- **The visual.** Zooming out to see the whole table's structure, then zooming in to read
  individual products, makes a dull grid interesting to explore.

## What I'd do with more time

- **Segmented sieve.** Sieve in cache-sized blocks, so memory stays small for very large N.
- **Browser tests** with Playwright for the canvas rendering and interactions.
  `renderer.js` and `app.js` run only in the browser, so the Node coverage report doesn't include them.
  Their maths lives in `viewport.js`, which is fully covered.
- **Generate in a Web Worker** or stream the response, for N in the millions, so the page never waits
  on one large JSON payload.
- **An accessible table view.** A canvas is invisible to screen readers. A paged HTML `<table>` for
  the region around the cursor would fix that.
- **CI**: run the tests and coverage on every push with GitHub Actions.
