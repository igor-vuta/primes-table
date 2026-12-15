# Primes Table

**Live demo: https://igor-vuta.github.io/primes-table/**

Takes a whole number **N** and outputs the multiplication table of the first N prime numbers,
as an (N+1) × (N+1) grid:

```
|   |  2 |  3 |  5 |
| 2 |  4 |  6 | 10 |
| 3 |  6 |  9 | 15 |
| 5 | 10 | 15 | 25 |
```

The brief asks for N of at least 10. This project goes much further: from **N = 1 up to
N = 1,000,000,000,000 (a trillion)**. That table would have 10²⁴ cells, more than there are
grains of sand on Earth. It is never built. Instead, the page computes the cells you are
looking at, exactly, as you look at them.

There are two front ends over one core of plain JavaScript, with **no dependencies**:

- an **interactive web page**: zoom from a single cell out to the whole table like a map,
  jump to any prime, hover to read exact products;
- a **console** version that prints the table as text.

Try these links:

| Link | What you see |
| --- | --- |
| [`?n=10`](https://igor-vuta.github.io/primes-table/?n=10) | The table from the brief, a little bigger |
| [`?n=1M`](https://igor-vuta.github.io/primes-table/?n=1M) | A million primes, all generated in your browser in ~30 ms |
| [`?n=1B&goto=1B`](https://igor-vuta.github.io/primes-table/?n=1B&goto=1B) | The corner of a billion × billion table: 22,801,763,489² |
| [`?n=1T&goto=1T`](https://igor-vuta.github.io/primes-table/?n=1T&goto=1T) | The trillionth prime squared, exactly (takes ~10 s, see below) |

---

## Contents

- [How to run it](#how-to-run-it)
- [Using the page](#using-the-page)
- [How it works](#how-it-works)
  - [1. The first N primes: Sieve of Eratosthenes](#1-the-first-n-primes-sieve-of-eratosthenes)
  - [2. Beyond a million: primes by position](#2-beyond-a-million-primes-by-position)
  - [3. The table is never stored](#3-the-table-is-never-stored)
  - [4. Drawing a trillion-by-trillion table](#4-drawing-a-trillion-by-trillion-table)
  - [5. One core, three places it runs](#5-one-core-three-places-it-runs)
- [Plugging in another algorithm](#plugging-in-another-algorithm)
- [Performance](#performance)
- [Tests](#tests)
- [Project layout](#project-layout)
- [API](#api)
- [Design](#design)
- [What I'm pleased with](#what-im-pleased-with)
- [What I'd do with more time](#what-id-do-with-more-time)

---

## How to run it

Requires **Node.js 20 or newer** (`.nvmrc` pins 24). There is nothing to install: no `npm install` step.

```bash
git clone https://github.com/igor-vuta/primes-table.git
cd primes-table
```

### Web page

```bash
npm start
```

Open http://localhost:3000. Run locally like this, the page uses the Node.js server's API to
compute primes. The status line says **computed on Node.js server**.

### Console

```bash
npm run cli -- 10
```

```
|    |  2 |  3 |   5 |   7 |  11 |  13 |  17 |  19 |  23 |  29 |
|  2 |  4 |  6 |  10 |  14 |  22 |  26 |  34 |  38 |  46 |  58 |
|  3 |  6 |  9 |  15 |  21 |  33 |  39 |  51 |  57 |  69 |  87 |
|  5 | 10 | 15 |  25 |  35 |  55 |  65 |  85 |  95 | 115 | 145 |
…
```

- Run without N (`npm run cli`) and it asks for one.
- `--mode=random` uses N distinct random primes instead of the first N.
- `--algorithm=trialDivision` swaps in the second algorithm.
- `--help` lists the options.

The console prints whole tables, so it allows N up to a million.

### Tests

```bash
npm test
```

```bash
npm run coverage
```

### Static build (what GitHub Pages serves)

```bash
npm run build:pages
```

This writes `_site/`. Serve it with any static file server, and the page notices there is no
API and runs the same prime code in a **Web Worker** in your browser instead.

---

## Using the page

| To | Do |
| --- | --- |
| Make a table | Type N and press **Generate**. N accepts `10`, `10,000`, `10k`, `2.5M`, `1B`, `1e12` |
| Try a size quickly | Click a preset: **3 · 10 · 100 · 10K · 1M · 1B · 1T** |
| Zoom | Scroll or pinch, **+ / −** keys or buttons, **double-click** (Shift + double-click to zoom out) |
| Move | Drag, or the arrow keys |
| See the whole table | **Fit** button or **F** |
| Back to the top-left corner | **Home** button or key |
| Jump to the k-th prime | **Go to prime #** (e.g. `1B`): shows row k and column k, where k² sits |
| Read a cell | Hover it. The footer shows both primes, their positions and the **exact** product |
| Share what you see | Copy the URL: it keeps `n`, `mode`, `algorithm` and `goto` |

What the picture means:

- **Colour** is the size of the product, on a square-root scale: slate for small, gold for large.
  It shows the curved bands where a × b is constant.
- **The gold-outlined diagonal** is the squares p × p. The table is symmetric across it
  (a × b = b × a). Hover any cell and its mirror image gets a dashed gold outline.
- **≈** in front of a number means an estimate shown while the exact prime is being computed
  (only in huge tables, see below).

---

## How it works

### 1. The first N primes: Sieve of Eratosthenes

[`src/primes/sieveOfEratosthenes.js`](src/primes/sieveOfEratosthenes.js)

Rather than testing numbers one at a time, the sieve **generates** all primes up to a limit in
one pass. Write down every number, and for each prime p cross out its multiples. Whatever is
never crossed out is prime. That is O(L log log L) work for a limit L, close to linear.

- **How far to sieve.** To get the *first N* primes the sieve needs a limit that is sure to
  reach the Nth prime. **Rosser's theorem** gives one: for N ≥ 6, the Nth prime is below
  N(ln N + ln ln N). The sieve is sized once, with no guessing and no re-sieving.
- **Odd numbers only.** 2 is the only even prime, so only odd numbers are stored.
  That halves the memory and the work.
- **Start at p².** Every smaller multiple of p has a smaller prime factor and is already crossed out.
- **`Uint8Array`.** One byte per odd number, in compact typed memory.

A million primes take ~30 ms.

[`src/primes/trialDivision.js`](src/primes/trialDivision.js) is the second algorithm: test each
odd candidate against the known primes up to its square root. It is simpler and much slower.
The tests use it as an independent check on the sieve.

### 2. Beyond a million: primes by position

Above a million, listing every prime stops being sensible. The first billion primes would take
~8 GB as a JavaScript array, and sieving up to the billionth (~2.3 × 10¹⁰) would need ~11 GB.
But to draw the part of the table on screen you only need the few hundred primes **at the
positions you are looking at**. So the question becomes: *what is the k-th prime, for any k up
to a trillion, without listing the ones before it?*

[`src/primes/nthPrime.js`](src/primes/nthPrime.js) answers it in three steps:

1. **Estimate** where the k-th prime lies, with Cipolla's asymptotic formula
   k(ln k + ln ln k − 1 + …). At k = 10⁹ it is off by less than 1 part in 100,000.
2. **Count** the primes below a point safely under that estimate, exactly, with
   **π(x)**, the prime-counting function ([`countPrimes.js`](src/primes/countPrimes.js)).
   Counting is far cheaper than listing.
   - This is the **Lucy Hedgehog** form of Legendre's method: O(x^¾) time and only O(√x) memory.
   - It keeps a running count S(v) for just the ~2√x values v = ⌊x / k⌋.
   - For each prime p it removes the numbers whose smallest factor is p:
     S(v) −= S(⌊v/p⌋) − S(p−1).

   π(10¹⁰) = 455,052,511 takes about 30 ms.
3. **Sieve forward** from that point with a **segmented sieve**
   ([`segmentedSieve.js`](src/primes/segmentedSieve.js)), counting primes until reaching
   position k. A segmented sieve needs only the primes up to √(high), so finding primes near
   3 × 10¹³ uses ~380,000 base primes plus a small window.

Two more tricks make browsing fast:

- **Blocks of 256.** The page asks for primes in blocks. Adjacent missing blocks go in a single
  request, so the expensive counting step runs once per screen instead of once per block.
- **Known-prime shortcut.** If the block just before is already loaded, its last prime and
  position are known, so the next block skips counting and sieves forward from there.
  Panning right or down along a huge table is nearly free. A jump to a new place costs one
  count: ~70 ms at 10⁹, ~10 s at 10¹².

The tests check the results against published values. For example, the 10⁹-th prime is
22,801,763,489 and the 10¹²-th is 29,996,224,275,833.

### 3. The table is never stored

At N = 10,000 the table has 10⁸ cells. The products need more than 32 bits, so storing them
would take ~800 MB, and still ~400 MB using the symmetry. At N = 10¹² it would be absurd.
Instead, **the primes are the table**: any cell is `p[row] × p[col]`, one multiplication.

- The **server** sends only primes, never products.
  A listed table is O(N) and a block is 256 numbers, instead of O(N²).
- The **console** version yields one line at a time, so even a big table is never held in memory
  all at once. Column widths are found in O(N): primes are sorted, so the widest number in a column
  is always in its last row.
- **Exact products.** JavaScript numbers are exact up to 2⁵³ ≈ 9 × 10¹⁵. Products of primes past
  ~95 million go beyond that, so those are multiplied as **BigInt**: 29,996,224,275,833² =
  899,773,470,806,072,985,267,843,889 is shown digit for digit.

### 4. Drawing a trillion-by-trillion table

[`public/js/renderer.js`](public/js/renderer.js), [`public/js/viewport.js`](public/js/viewport.js)

The table is drawn on a `<canvas>`, and only what is on screen is ever computed. The cost of a
frame depends on the size of the screen, never on N.

- **Zoomed in:** each visible cell is a rounded tile with its product **centred**. The text
  picks the most exact form that fits:
  1. the full number, shrinking the font if needed;
  2. the full number wrapped onto two or three lines at its commas;
  3. only then a compact form (`11B`, `5.2e20`).
- **Zoomed out** below a few pixels per cell, every screen pixel is coloured by the cell under it.
  A heat map of the whole table, drawn straight into an `ImageData` buffer. Here a pixel can
  cover millions of cells, so colours use the *estimated* prime at each position. The
  difference is invisible at that scale, and it means nothing needs to be computed.
- The view is just `{ cellSize, offsetX, offsetY }`. Zooming keeps the point under the cursor
  fixed: the same maths as a map. All of it is pure functions in `viewport.js`, unit-tested in Node.
- Indices go up to 10¹², past the range of `Int32Array`, so the per-pixel index buffers are
  `Float64Array`.

### 5. One core, three places it runs

```
                    src/primes/  (pure ES modules, no Node or DOM APIs)
          ┌──────────────────────────┼──────────────────────────┐
          ▼                          ▼                          ▼
   src/cli.js                 src/server/app.js           public/js/primeWorker.js
   console table              GET /api/primes             Web Worker in the browser
                              GET /api/primes/range       (GitHub Pages: no server)
                                     │                          │
                                     └───── public/js/backends.js ─────┘
                                       picks the API if it answers, else the worker
                                                   │
                                     public/js/primeSource.js
                               ListedPrimes (N ≤ 1M) · PositionalPrimes (blocks)
                                                   │
                                     public/js/renderer.js → <canvas>
```

The prime code has no idea whether it runs in a terminal, a server or a browser thread.
The server serves `src/primes/` at `/primes/` and the Pages build copies it to the same path,
so the browser imports the very same files the tests run against.

---

## Plugging in another algorithm

Every "first N primes" algorithm has the same shape, `(n) => the first n primes, ascending`.
They are listed in one registry in [`src/primes/index.js`](src/primes/index.js):

```js
export const ALGORITHMS = Object.freeze({
  sieve: sieveOfEratosthenes,
  trialDivision,
});
```

To add one, say a Sieve of Atkin or a wheel-factorised sieve:

1. Write `src/primes/sieveOfAtkin.js` exporting `firstNPrimes(n)`.
2. Add one line to `ALGORITHMS`.
3. Add an `<option>` to the page's Algorithm menu.

The API, CLI (`--algorithm=sieveOfAtkin`) and the "every algorithm agrees" test pick it up
automatically.

Data sources are pluggable the same way. The renderer only calls `get(i)` and `approx(i)` on a
prime source, and a backend only has to provide `list()` and `range()`.

---

## Performance

Measured on an Apple M3 with Node.js 24. The browser runs the same code at much the same speed.

| Task | Time |
| --- | --- |
| First 10,000 primes (sieve) | ~0.3 ms |
| First 100,000 primes | ~5 ms |
| First 1,000,000 primes | ~30 ms |
| π(10¹⁰), counting without listing | ~30 ms |
| The 10⁹-th prime, from scratch | ~70 ms |
| The 10¹⁰-th prime | ~0.3 s |
| The 10¹¹-th prime | ~1.6 s |
| The 10¹²-th prime | ~10 s |
| Next block of 256 after a loaded one (any N) | a few ms (no counting) |
| One frame of the page, any N | bounded by screen size |

[`test/performance.test.js`](test/performance.test.js) asserts the sieve timings with generous
limits, so CI catches it if someone swaps in a slow algorithm.

**Why the limit is a trillion:** counting is O(x^¾). Each 10× in N costs ~6× in time, so 10¹³ would
mean a minute per jump. A full Meissel–Lehmer or Deléglise–Rivat implementation would push that
further (see below).

---

## Tests

118 tests on Node's built-in test runner (`node:test`), with **no test dependencies**.
Coverage is 99.8% of lines in the Node-testable code.

They cover:

- **Correctness against independent references:**
  - sieve versus trial division for every N up to 500 and at N = 20,000;
  - π(x) versus the sieve for every x up to 3,000;
  - the segmented sieve versus the plain sieve on many windows.
- **Known published values:** π(10¹)…π(10¹⁰), the 10⁶…10⁹-th primes, and the primes just above 10¹².
- **Boundaries:**
  - N = 1;
  - N = 6, where the bound formula takes over;
  - the 2,000,000 switch from direct sieving to counting;
  - block edges;
  - the last block of a table;
  - 2⁵³ for products.
- **The brief's exact output** for N = 3, character for character.
- **Input validation:** API, CLI, the `1B` / `1e12` parser, path traversal on the static server.
- **Browser logic without a browser:**
  - zoom anchoring, panning limits, visible ranges, colours, cell text fitting;
  - block batching, the known-prime shortcut, retry after failure and cache eviction in the prime source, with a fake backend.
- **Performance budgets** for the sieve.

`renderer.js`, `app.js`, `backends.js` and `primeWorker.js` need a real browser (canvas, DOM,
workers), so the Node coverage report doesn't include them. Their logic lives in the tested
modules above, and they were checked by hand in the browser at desktop and mobile sizes.

CI ([`.github/workflows/pages.yml`](.github/workflows/pages.yml)) runs the tests on Node 20 and
24 for every push and pull request, then deploys the page to GitHub Pages from `main`.

---

## Project layout

```
src/
  primes/                  the core: pure, used by CLI, server and browser
    sieveOfEratosthenes.js   first N primes (odd-only sieve, Rosser bound)
    trialDivision.js         second algorithm and test reference
    randomPrimes.js          N distinct random primes (sieve + partial Fisher–Yates)
    countPrimes.js           π(x), Lucy Hedgehog, O(x^¾)
    segmentedSieve.js        primes in [low, high]
    nthPrime.js              primes by position: estimate → count → sieve forward
    limits.js                size limits shared by server, CLI and page
    index.js                 algorithm registry and public API
  parseOptions.js          input validation for API and CLI
  server/                  node:http server: API + static files
  table/formatTable.js     the plain-text table
  cli.js                   console front end
public/
  index.html, styles.css   the page (inline SVG icon set, no libraries)
  js/app.js                wiring: form, presets, go-to, zoom/pan/pinch, URL state
  js/renderer.js           canvas drawing
  js/viewport.js           pure geometry, colours and number formatting
  js/primeSource.js        listed primes vs. primes fetched by position in blocks
  js/backends.js           Node API or Web Worker
  js/primeWorker.js        runs src/primes in a browser thread
  js/parseN.js             reads "10k", "1B", "1e12"
scripts/build-pages.js     static site for GitHub Pages
test/                      one node:test file per module
DESIGN.md                  design tokens and rules for the page
```

---

## API

| Request | Response |
| --- | --- |
| `GET /api/primes?n=10&mode=first&algorithm=sieve` | `{ n, mode, algorithm, elapsedMs, primes: [2, 3, 5, …] }` (N ≤ 1,000,000) |
| `GET /api/primes/range?start=1000000000&count=3` | `{ start, count, elapsedMs, primes: [22801763489, …] }` (start + count − 1 ≤ 10¹², count ≤ 4096) |
| `…/range?…&knownPosition=…&knownPrime=…` | Same, sieving forward from a known prime instead of counting |

`mode=random` returns N distinct random primes below 10 million (at most 664,579 of them).
Invalid input gets `400` and `{ error }`, with a message that says what is allowed.

---

## Design

The page follows [`DESIGN.md`](DESIGN.md):

- dark, quiet chrome, so the table is the only colourful thing on screen;
- one gold accent for the diagonal, the active row and column, and the primary button;
- Geist for the interface and Geist Mono with tabular figures for numbers;
- one hand-drawn inline-SVG icon set in a single stroke weight;
- visible focus rings, full keyboard control of the canvas, `prefers-reduced-motion` respected;
- a layout that works on phones (pinch to zoom).

It was reviewed against the Vercel Web Interface Guidelines.

---

## What I'm pleased with

- **The jump from "N ≥ 10" to "N ≤ 10¹²".** The interesting problem turned out not to be
  generating primes but *not* generating them: counting with π(x), then sieving only the window
  that is needed. The page shows exact 27-digit products of trillionth primes and never holds
  more than a few thousand primes in memory.
- **Exactness everywhere it can be seen.** Cells show the full product whenever it can fit,
  even across lines. Estimates are only used where a pixel covers millions of cells, and are
  always marked with ≈.
- **One core, three runtimes.** The same files run under `node --test`, behind the HTTP API
  and inside a browser Web Worker on GitHub Pages, with no build step or bundler.
- **Small, explainable pieces.** Each algorithm is one short file with the idea written at the
  top. The renderer's maths is pure and tested. The page's data layer is two classes behind one
  interface.
- **Tests that check against independent sources:** another algorithm, published values,
  the brief's own example.

## What I'd do with more time

- **Faster counting.** Replace Lucy Hedgehog (O(x^¾)) with Meissel–Lehmer or Deléglise–Rivat
  (~O(x^⅔)). Jumps at 10¹² would drop from ~10 s to well under a second, and N could go past 10¹³.
- **Cache counts.** Keep a small table of π at checkpoints, so a jump near a checkpoint needs no counting.
- **Parallel workers.** Fetch the row block and the column block in two workers at once.
  Run the server's heavy requests in `worker_threads` so they don't block other requests.
- **Browser tests** with Playwright for the canvas, gestures and the worker fallback, run in CI.
- **An accessible table view.** A canvas is invisible to screen readers. A small HTML `<table>`
  of the region around the focused cell, kept in sync, would fix that.
- **Wheel factorisation** in the sieves (skip multiples of 2, 3 and 5) for roughly another 2× in speed.
