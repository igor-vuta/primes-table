import { TableRenderer } from './renderer.js';
import { onThemeChange } from './theme.js';
import { showCode } from './codeView.js';
import {
  MAX_CELL_SIZE,
  cellAt,
  cellWidth,
  clampView,
  compactNumber,
  exactProduct,
  fillAspect,
  fitCellSize,
  panBy,
  showsWholeTable,
  visibleRange,
  zoomAt,
} from './viewport.js';
import { ListedPrimes, PositionalPrimes } from './primeSource.js';
import { detectBackend } from './backends.js';
import { parseN, shortN } from './parseN.js';
import { estimateNthPrime } from '../primes/nthPrime.js';
import { DEFAULT_RANDOM_LIMIT } from '../primes/randomPrimes.js';
import { MAX_LISTED_N, MAX_TABLE_N } from '../primes/limits.js';

/** Cells this tall always have room for their number; a table that fits at MIN_FIT_SIZE opens whole. */
const READABLE_CELL_SIZE = 64;
const MIN_FIT_SIZE = 26;
/** "Go to prime #" is only useful once a table is too long to take in at a glance. */
const JUMP_FROM_N = 20;
/** A press that moves less than this is a click, not a drag. */
const CLICK_SLOP = 5;
const ZOOM_STEP = 1.5;
const PRESETS = [3, 10, 100, 1000, 10_000, 1_000_000, 1_000_000_000, 1_000_000_000_000];
/** π(10^7): how many primes random mode can choose from. */
const RANDOM_POOL_SIZE = 664_579;

const $ = (selector) => document.querySelector(selector);
const form = $('#controls');
const input = $('#n');
// The two segmented controls are radio groups: form.elements.mode.value is 'first' or 'random'.
const modeSelect = form.elements.mode;
const algorithmSelect = form.elements.algorithm;
const statusBox = $('#status');
const statusText = $('#status-text');
const infoFactors = $('#info-factors');
const infoProduct = $('#info-product');
const stage = $('#stage');
const canvas = $('#table');
const loading = $('#loading');
const loadingText = $('#loading-text');

const renderer = new TableRenderer(canvas);
const backendReady = detectBackend();
const fmt = (n) => n.toLocaleString('en-US');

let source = null;
let view = null;
let hover = null;
/** The clicked cell: its product stays in the toolbar when the pointer leaves. */
let selected = null;
/** True until the user moves or zooms: such a table is laid out again when the window changes. */
let untouched = true;
let frameRequested = false;
let listPending = false;

// --- Generating -------------------------------------------------------------

for (const n of PRESETS) {
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.textContent = shortN(n);
  chip.title = `N = ${fmt(n)}`;
  chip.addEventListener('click', () => {
    input.value = shortN(n);
    form.requestSubmit();
  });
  $('.presets').append(chip);
}

/** Highlights the preset that matches N, if any. */
function markPreset(n) {
  for (const chip of $('.presets').children) chip.setAttribute('aria-pressed', String(parseN(chip.textContent) === n));
}

// Choosing an option applies it at once; only a typed N waits for Enter or Show.
form.addEventListener('change', (event) => {
  if (event.target.type === 'radio') form.requestSubmit();
});

/** Turns the algorithm choice off, and says why, where it has no effect. */
function updateAlgorithmChoice(n, mode) {
  const note = $('#algorithm-note');
  let reason = '';
  if (mode === 'random') reason = 'Random primes are always picked from the sieve.';
  else if (n > MAX_LISTED_N) reason = 'Above 1M, primes are found by position, only where you look.';
  $('#algorithm-group').disabled = Boolean(reason);
  note.textContent = reason;
  note.hidden = !reason;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const n = parseN(input.value);
  const mode = modeSelect.value;
  const error = validate(n, mode);
  updateAlgorithmChoice(n, mode);
  input.setAttribute('aria-invalid', String(Boolean(error)));
  if (error) {
    if (document.activeElement?.type !== 'radio') input.focus();
    return showError(error);
  }
  saveToUrl({ n: input.value.trim(), mode, algorithm: algorithmSelect.value });
  markPreset(n);

  const backend = await backendReady;
  if (n > MAX_LISTED_N) return showPositional(n, backend);

  listPending = true;
  updateLoading();
  try {
    const result = await backend.list({ n, mode, algorithm: algorithmSelect.value });
    showListed(result, backend);
  } catch (err) {
    showError(err.message);
  } finally {
    listPending = false;
    updateLoading();
  }
});

function validate(n, mode) {
  if (Number.isNaN(n)) return 'N must be a whole number, like 10, 10k, 1B or 1e12';
  if (n < 1) return 'N must be at least 1';
  if (n > MAX_TABLE_N) return `N can be at most ${fmt(MAX_TABLE_N)} (one trillion)`;
  if (mode === 'random' && n > RANDOM_POOL_SIZE) {
    return `Random mode picks from the ${fmt(RANDOM_POOL_SIZE)} primes below ${fmt(DEFAULT_RANDOM_LIMIT)}, so N can be at most that`;
  }
  return null;
}

function showError(message) {
  statusBox.classList.add('error');
  statusText.textContent = message;
}

/** N up to a million: every prime is generated at once and kept in memory. */
function showListed({ primes, elapsedMs, mode, algorithm }, backend) {
  const algorithmName = algorithm === 'sieve' || mode === 'random' ? 'sieve' : 'trial division';
  const what = `${fmt(primes.length)}${mode === 'random' ? ' random' : ''} primes by ${algorithmName}`;
  setStatus(what, `${elapsedMs} ms`, backend);
  startTable(new ListedPrimes(primes));
}

/** N beyond a million: primes are found by position, only for what is on screen. */
function showPositional(n, backend) {
  setStatus(`${fmt(n)} primes, found as you look around`, null, backend);
  const positional = new PositionalPrimes({
    n,
    estimate: estimateNthPrime,
    fetchRange: (start, count) => backend.range(start, count).then((result) => result.primes),
    onLoad: () => {
      if (source !== positional) return; // a newer table replaced this one
      describeHover();
      updateLoading();
      requestDraw();
    },
  });
  startTable(positional);
}

/** "10 primes by sieve in 0.009 ms · in your browser" next to the Show button. */
function setStatus(text, time, backend) {
  statusBox.classList.remove('error');
  const where = backend.name.startsWith('Node') ? 'on the Node.js server' : 'in your browser';
  const timeEl = document.createElement('span');
  timeEl.className = 'time';
  timeEl.textContent = time ?? '';
  statusText.replaceChildren(text, time ? ' in ' : '', timeEl, ` · ${where}`);
}

function startTable(newSource) {
  source = newSource;
  renderer.setSource(source);
  $('#jump').hidden = source.n <= JUMP_FROM_N;
  $('#jump-to').value = '';
  view = openingView();
  untouched = true;
  hover = null;
  selected = null;
  describeHover();
  updateLoading();
  requestDraw();
}

/** A table that can be read whole is shown whole; a bigger one opens at its top-left corner. */
function openingView() {
  const { width, height } = bodySize();
  const aspect = fillAspect(width, height);
  const fit = fitCellSize(source.n, width, height, aspect);
  const cellSize = fit >= MIN_FIT_SIZE ? fit : READABLE_CELL_SIZE;
  return clampView({ n: source.n, width, height, aspect, cellSize, offsetX: 0, offsetY: 0 });
}

// --- Drawing ----------------------------------------------------------------

function bodySize() {
  const rect = stage.getBoundingClientRect();
  return {
    width: Math.max(0, rect.width - renderer.headerWidth),
    height: Math.max(0, rect.height - renderer.headerHeight),
  };
}

function requestDraw() {
  if (frameRequested) return;
  frameRequested = true;
  requestAnimationFrame(() => {
    frameRequested = false;
    if (!view) return;
    loadVisiblePrimes();
    updateZoomButtons();
    renderer.draw(view, hover ?? selected, window.devicePixelRatio || 1);
  });
}

function updateZoomButtons() {
  const whole = showsWholeTable(view);
  $('#zoom-in').disabled = view.cellSize >= MAX_CELL_SIZE;
  $('#zoom-out').disabled = whole;
  $('#zoom-fit').disabled = whole;
  // With the whole table on screen a finger has nothing to move, so it scrolls the page instead.
  canvas.style.touchAction = whole ? 'pan-y' : 'none';
  canvas.classList.toggle('movable', !whole);
}

/** For huge tables, ask for the exact primes on screen (once cells are big enough to matter). */
function loadVisiblePrimes() {
  if (view.cellSize < 3) return;
  const rows = visibleRange(view.offsetY, view.cellSize, view.height, view.n);
  const cols = visibleRange(view.offsetX, cellWidth(view), view.width, view.n);
  source.request(rows.first, rows.last);
  source.request(cols.first, cols.last);
  updateLoading();
}

// The loader shows how long the current computation has been running, because
// a jump deep into a huge table (say the trillionth prime) takes several seconds.
let busySince = 0;
let loadingTimer = 0;

function updateLoading() {
  const busy = listPending || Boolean(source?.isLoading());
  if (busy && !busySince) {
    busySince = performance.now();
    loadingTimer = setInterval(renderLoadingText, 250);
  } else if (!busy && busySince) {
    busySince = 0;
    clearInterval(loadingTimer);
  }
  loading.hidden = !busy;
  if (busy) renderLoadingText();
}

function renderLoadingText() {
  const seconds = (performance.now() - busySince) / 1000;
  const what = listPending ? `Generating ${input.value.trim()} primes` : 'Counting primes to find these positions';
  const hint = !listPending && source.n > 1e10 && seconds > 1.5 ? ' · huge N: up to ~30 s' : '';
  loadingText.textContent = `${what}… ${seconds.toFixed(1)} s${hint}`;
}

new ResizeObserver(() => {
  const dpr = window.devicePixelRatio || 1;
  const rect = stage.getBoundingClientRect();
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  canvas.style.width = `${rect.width}px`;
  canvas.style.height = `${rect.height}px`;
  if (view) view = untouched ? openingView() : clampView({ ...view, ...bodySize() });
  requestDraw();
}).observe(stage);

// --- Interaction: zoom, pan, pinch, hover -------------------------------------

/** Pointer position relative to the table body (excluding headers). */
function bodyPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: event.clientX - rect.left - renderer.headerWidth,
    y: event.clientY - rect.top - renderer.headerHeight,
  };
}

function update(nextView) {
  view = nextView;
  untouched = false;
  requestDraw();
}

const centre = () => ({ x: view.width / 2, y: view.height / 2 });
const zoomBy = (factor, at = centre()) => view && update(zoomAt(view, factor, at.x, at.y));

canvas.addEventListener(
  'wheel',
  (event) => {
    if (!view) return;
    // A trackpad pinch arrives as a wheel event with ctrlKey set (as does Ctrl/⌘ + mouse wheel):
    // that zooms. A two-finger swipe or a plain mouse wheel moves the table.
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault();
      zoomBy(Math.exp(-event.deltaY * 0.01), bodyPoint(event));
      hoverAt(event);
    } else {
      const lines = event.deltaMode === 1 ? 16 : 1; // some mice report lines, not pixels
      const dx = event.shiftKey && !event.deltaX ? event.deltaY : event.deltaX;
      const dy = event.shiftKey && !event.deltaX ? 0 : event.deltaY;
      const next = panBy(view, -dx * lines, -dy * lines);
      // At the table's edge (or when all of it is visible) the page scrolls as usual.
      if (next.offsetX === view.offsetX && next.offsetY === view.offsetY) return;
      event.preventDefault();
      update(next);
      hoverAt(event);
    }
  },
  { passive: false },
);

// One pointer drags; two pointers pinch-zoom around their midpoint.
const pointers = new Map();
let pressedAt = null;

canvas.addEventListener('pointerdown', (event) => {
  if (!view) return;
  canvas.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  pressedAt = pointers.size === 1 ? { x: event.clientX, y: event.clientY } : null;
});

canvas.addEventListener('pointermove', (event) => {
  if (!view) return;
  const previous = pointers.get(event.pointerId);
  if (previous) {
    const current = { x: event.clientX, y: event.clientY };
    if (pressedAt) {
      // Ignore the tremble of a click, so that selecting a cell doesn't nudge the table.
      if (Math.hypot(current.x - pressedAt.x, current.y - pressedAt.y) < CLICK_SLOP) return;
      pressedAt = null;
      canvas.classList.add('dragging');
    }
    untouched = false;
    if (pointers.size === 1) {
      view = panBy(view, current.x - previous.x, current.y - previous.y);
    } else if (pointers.size === 2) {
      const [other] = [...pointers].filter(([id]) => id !== event.pointerId).map(([, p]) => p);
      const before = Math.hypot(previous.x - other.x, previous.y - other.y);
      const after = Math.hypot(current.x - other.x, current.y - other.y);
      const rect = canvas.getBoundingClientRect();
      const mid = {
        x: (current.x + other.x) / 2 - rect.left - renderer.headerWidth,
        y: (current.y + other.y) / 2 - rect.top - renderer.headerHeight,
      };
      if (before > 0) view = zoomAt(view, after / before, mid.x, mid.y);
    }
    pointers.set(event.pointerId, current);
  }
  hoverAt(event);
  requestDraw();
});

/** Hovers the cell under the pointer, which also changes when the table moves beneath it. */
function hoverAt(event) {
  const { x, y } = bodyPoint(event);
  const next = cellAt(view, x, y);
  if (next?.row === hover?.row && next?.col === hover?.col) return;
  hover = next;
  describeHover();
}

const endPointer = (event) => {
  pointers.delete(event.pointerId);
  if (pointers.size === 0) canvas.classList.remove('dragging');
};
canvas.addEventListener('pointerup', (event) => {
  if (pressedAt && view) {
    const { x, y } = bodyPoint(event);
    selected = cellAt(view, x, y);
    hover = event.pointerType === 'mouse' ? selected : null;
    describeHover();
    requestDraw();
  }
  pressedAt = null;
  endPointer(event);
});
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('pointerleave', () => {
  hover = null;
  describeHover();
  requestDraw();
});

const goHome = () => view && update(clampView({ ...view, offsetX: 0, offsetY: 0 }));
const fitAll = () => {
  if (!view) return;
  const aspect = fillAspect(view.width, view.height);
  update(clampView({ ...view, aspect, cellSize: 0 }));
};

canvas.addEventListener('keydown', (event) => {
  if (!view) return;
  const step = Math.max(view.cellSize, 48);
  const moves = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
  if (moves[event.key]) update(panBy(view, ...moves[event.key]));
  else if (event.key === '+' || event.key === '=') zoomBy(ZOOM_STEP);
  else if (event.key === '-') zoomBy(1 / ZOOM_STEP);
  else if (event.key === 'Home') goHome();
  else if (event.key === 'Escape') {
    selected = null;
    hover = null;
    describeHover();
    requestDraw();
  } else if (event.key === 'f' || event.key === 'F') fitAll();
  else return;
  event.preventDefault();
});

canvas.addEventListener('dblclick', (event) => {
  if (!view) return;
  // From the heat map, go straight to readable numbers; after that, one step at a time.
  const factor = view.cellSize < MIN_FIT_SIZE ? READABLE_CELL_SIZE / view.cellSize : ZOOM_STEP;
  const point = bodyPoint(event);
  zoomBy(event.shiftKey ? 1 / factor : factor, point);
  selected = cellAt(view, point.x, point.y); // now an exact cell, not the pixel that held thousands
  hover = null;
  describeHover();
});

/** "Go to prime #k": show the k-th prime's row and column, where the square k × k sits. */
$('#jump').addEventListener('submit', (event) => {
  event.preventDefault();
  if (!view) return;
  const jumpInput = $('#jump-to');
  const k = parseN(jumpInput.value);
  const valid = Number.isSafeInteger(k) && k >= 1 && k <= view.n;
  jumpInput.setAttribute('aria-invalid', String(!valid));
  if (!valid) {
    jumpInput.focus();
    return showError(`Go to: enter a prime number position from 1 to ${fmt(view.n)}`);
  }
  saveToUrl({ goto: jumpInput.value.trim() });
  const cellSize = Math.max(view.cellSize, READABLE_CELL_SIZE);
  const width = cellWidth({ ...view, cellSize });
  const index = k - 1;
  update(
    clampView({
      ...view,
      cellSize,
      offsetX: index * width - view.width / 2 + width / 2,
      offsetY: index * cellSize - view.height / 2 + cellSize / 2,
    }),
  );
  selected = { row: index, col: index };
  hover = null;
  describeHover();
});

$('#zoom-in').addEventListener('click', () => zoomBy(ZOOM_STEP));
$('#zoom-out').addEventListener('click', () => zoomBy(1 / ZOOM_STEP));
$('#zoom-fit').addEventListener('click', fitAll);

/** Toolbar readout for the hovered or clicked cell: positions, primes and the exact product. */
function describeHover() {
  const cell = hover ?? selected;
  $('#info').classList.toggle('empty', !cell);
  if (!cell || !source) {
    infoFactors.textContent = source ? 'Pick a cell for its product' : '';
    infoProduct.textContent = '';
    return;
  }
  const { row, col } = cell;
  const a = source.get(row);
  const b = source.get(col);
  // For big tables, say which prime it is too: "7 (#4)" is the 4th prime.
  const position = (i) => (source.n > 100 ? ` (#${fmt(i + 1)})` : '');
  const prime = (value, i) => (value === undefined ? `≈${compactNumber(source.approx(i))}` : fmt(value));
  const product =
    a !== undefined && b !== undefined
      ? exactProduct(a, b)
      : `≈${compactNumber(source.approx(row) * source.approx(col))}`;
  const left = `${prime(a, row)}${position(row)}`;
  const right = `${prime(b, col)}${position(col)}`;
  infoFactors.textContent = row === col ? `${left} squared` : `${left} × ${right}`;
  infoProduct.textContent = `= ${product}`;
}

showCode($('#code'));

// Light or dark follows the system, also when it switches while the page is open.
onThemeChange((theme) => {
  renderer.setTheme(theme);
  requestDraw();
});

// --- Shareable links: ?n=1T&mode=first&algorithm=sieve&goto=1T --------------

function saveToUrl(changes) {
  const params = new URLSearchParams(location.search);
  if ('n' in changes) params.delete('goto'); // a new table starts at the top-left
  for (const [key, value] of Object.entries(changes)) params.set(key, value);
  history.replaceState(null, '', `?${params}`);
}

async function restoreFromUrl() {
  const params = new URLSearchParams(location.search);
  if (params.has('n')) input.value = params.get('n');
  if (params.has('mode')) modeSelect.value = params.get('mode');
  if (params.has('algorithm')) algorithmSelect.value = params.get('algorithm');
  form.requestSubmit();
  if (params.has('goto')) {
    // Wait for the table (and the backend) to be ready, then jump.
    await backendReady;
    const waitForTable = () => {
      if (!view) return requestAnimationFrame(waitForTable);
      $('#jump-to').value = params.get('goto');
      $('#jump').requestSubmit();
    };
    waitForTable();
  }
}

// Show the table from the link, or the example table, straight away.
restoreFromUrl();
