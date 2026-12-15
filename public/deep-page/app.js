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
import { findCell } from './search.js';
import { estimateNthPrime } from '../deep/nthPrime.js';
import { DEFAULT_RANDOM_LIMIT } from '../deep/randomPrimes.js';
import { MAX_LISTED_N, MAX_TABLE_N } from '../deep/limits.js';

/** Cells this tall always have room for their number; a table that fits at MIN_FIT_SIZE opens whole. */
const READABLE_CELL_SIZE = 64;
const MIN_FIT_SIZE = 26;
/** A press that moves less than this is a click, not a drag. */
const CLICK_SLOP = 5;
const ZOOM_STEP = 1.5;
/** The largest table of the simple page: going back keeps N up to here. */
const SIMPLE_MAX_N = 100;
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
  $('#simple-mode').href = n <= SIMPLE_MAX_N ? `index.html?n=${n}` : 'index.html';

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
    fetchPosition: (value) => backend.position(value),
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
  showSearchNote('');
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
  const whole = wholeView();
  if (Math.min(whole.cellSize, cellWidth(whole)) >= MIN_FIT_SIZE) return whole;
  return clampView({ ...whole, cellSize: READABLE_CELL_SIZE, offsetX: 0, offsetY: 0 });
}

/** The whole table, its cells shaped to fill the stage. */
function wholeView() {
  const { width, height } = bodySize();
  let aspect = fillAspect(width, height);
  // Tall cells suit a small table on a phone; in a big one, zoomed in, they would be too narrow for numbers.
  if (fitCellSize(source.n, width, height, aspect) * aspect < MIN_FIT_SIZE) aspect = Math.max(aspect, 1);
  return clampView({ n: source.n, width, height, aspect, cellSize: 0, offsetX: 0, offsetY: 0 });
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
    drawNow();
  });
}

function drawNow() {
  if (!view) return;
  loadVisiblePrimes();
  updateZoomButtons();
  renderer.draw(view, hover ?? selected, window.devicePixelRatio || 1);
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
  const busy = listPending || searching || Boolean(source?.isLoading());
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
  const what = listPending ? `Generating ${input.value.trim()} primes` : searching ? 'Counting the primes below that number' : 'Counting primes to find these positions';
  const hint = !listPending && source.n > 1e10 && seconds > 1.5 ? ' · huge N: up to ~30 s' : '';
  loadingText.textContent = `${what}… ${seconds.toFixed(1)} s${hint}`;
}

/**
 * Matches the canvas to its box. Setting a canvas's size also erases it, so it is
 * redrawn right here, before the browser paints: waiting for the next frame shows
 * an empty table in between, which flickers while a phone's address bar slides away.
 */
function fitCanvasToStage() {
  const dpr = window.devicePixelRatio || 1;
  const rect = stage.getBoundingClientRect();
  const width = Math.round(rect.width * dpr);
  const height = Math.round(rect.height * dpr);
  if (canvas.width === width && canvas.height === height) return;
  canvas.width = width;
  canvas.height = height;
  canvas.style.width = `${rect.width}px`;
  canvas.style.height = `${rect.height}px`;
  if (view) {
    if (untouched) view = openingView();
    else if (showsWholeTable(view)) view = wholeView(); // it was all visible, so it stays so
    else view = clampView({ ...view, ...bodySize() });
  }
  drawNow();
}
new ResizeObserver(fitCanvasToStage).observe(stage);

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
const fitAll = () => view && update(wholeView());

canvas.addEventListener('keydown', (event) => {
  if (!view) return;
  const step = Math.max(view.cellSize, 48);
  const moves = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
  if (moves[event.key]) update(panBy(view, ...moves[event.key]));
  else if (event.key === '+' || event.key === '=') zoomBy(ZOOM_STEP);
  else if (event.key === '-') zoomBy(1 / ZOOM_STEP);
  else if (event.key === 'Home') goHome();
  else if (event.key === 'f' || event.key === 'F') fitAll();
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

// --- Searching by index or by prime ------------------------------------------------

const searchForm = $('#search');
const searchText = $('#search-text');
const searchBy = searchForm.elements.by;
let searching = false;

function updateSearchHint() {
  searchText.placeholder = searchBy.value === 'index' ? '5 or 5 x 8' : '11 or 11 x 19';
}
updateSearchHint();
searchForm.addEventListener('change', (event) => {
  if (event.target.type !== 'radio') return;
  updateSearchHint();
  showSearchNote('');
});

function showSearchNote(text, isError = false) {
  const note = $('#search-note');
  note.textContent = text;
  note.hidden = !text;
  note.classList.toggle('error', isError);
  searchText.setAttribute('aria-invalid', String(isError));
}

searchForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!view || searching) return;
  const searched = source;
  const text = searchText.value.trim();
  const by = searchBy.value;
  showSearchNote('');
  searching = true;
  updateLoading();
  let found;
  try {
    found = await findCell(text, by, searched);
  } catch (err) {
    found = { error: err.message };
  }
  searching = false;
  updateLoading();
  if (source !== searched) return; // a newer table replaced the one being searched
  if (found.error) return showSearchNote(found.error, true);
  showSearchNote(found.note);
  saveToUrl({ goto: text, by });
  selected = { row: found.row, col: found.col };
  hover = null;
  describeHover();
  // Cells that are readable already keep their size.
  centreOn(selected, view.cellSize >= MIN_FIT_SIZE ? view.cellSize : READABLE_CELL_SIZE);
});

function centreOn({ row, col }, cellSize) {
  const width = cellWidth({ ...view, cellSize });
  update(
    clampView({
      ...view,
      cellSize,
      offsetX: (col + 0.5) * width - view.width / 2,
      offsetY: (row + 0.5) * cellSize - view.height / 2,
    }),
  );
}

// --- Full-screen view ---------------------------------------------------------------

// It fills the window rather than using the Fullscreen API, which iPhones don't have.
// It is a step in the browser history, so "back" closes it, and the link opens it.
const isExpanded = () => document.body.classList.contains('expanded');
let openedFromPage = false;

function setExpanded(expanded) {
  if (expanded === isExpanded()) return;
  document.body.classList.toggle('expanded', expanded);
  for (const el of document.querySelectorAll('.hero, #controls, #code')) el.inert = expanded;
  $('#expand').textContent = expanded ? 'Close' : 'Full screen';
  $('#expand').setAttribute('aria-pressed', String(expanded));
  fitCanvasToStage();
  if (view && selected && !showsWholeTable(view)) centreOn(selected, view.cellSize);
}

$('#expand').addEventListener('click', () => {
  if (isExpanded()) return closeExpanded();
  const params = new URLSearchParams(location.search);
  params.set('view', 'table');
  history.pushState(null, '', `?${params}`);
  openedFromPage = true;
  setExpanded(true);
});

function closeExpanded() {
  const params = new URLSearchParams(location.search);
  params.delete('view');
  if (openedFromPage) {
    const url = `?${params}`;
    // Step back, then carry over anything searched for while it was open.
    addEventListener('popstate', () => history.replaceState(null, '', url), { once: true });
    history.back();
  } else {
    history.replaceState(null, '', `?${params}`);
    setExpanded(false);
  }
}

addEventListener('popstate', () => {
  const expanded = new URLSearchParams(location.search).get('view') === 'table';
  openedFromPage = expanded;
  setExpanded(expanded);
});

// Escape first lets go of the selected cell, then leaves the full-screen view.
addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (selected) {
    selected = null;
    hover = null;
    describeHover();
    requestDraw();
  } else if (isExpanded()) closeExpanded();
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
  // Say which prime it is too: "7 (#4)" is the 4th prime.
  const position = (i) => ` (#${fmt(i + 1)})`;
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

// --- Shareable links: ?n=1T&mode=first&algorithm=sieve&goto=1T&by=index&view=table --------------

function saveToUrl(changes) {
  const params = new URLSearchParams(location.search);
  if ('n' in changes) {
    params.delete('goto'); // a new table starts at the top-left
    params.delete('by');
  }
  for (const [key, value] of Object.entries(changes)) params.set(key, value);
  history.replaceState(null, '', `?${params}`);
}

async function restoreFromUrl() {
  const params = new URLSearchParams(location.search);
  if (params.has('n')) input.value = params.get('n');
  if (params.has('mode')) modeSelect.value = params.get('mode');
  if (params.has('algorithm')) algorithmSelect.value = params.get('algorithm');
  setExpanded(params.get('view') === 'table');
  form.requestSubmit();
  if (params.has('goto')) {
    // Wait for the table (and the backend) to be ready, then jump.
    await backendReady;
    const waitForTable = () => {
      if (!view) return requestAnimationFrame(waitForTable);
      searchText.value = params.get('goto');
      if (params.has('by')) searchBy.value = params.get('by');
      updateSearchHint();
      searchForm.requestSubmit();
    };
    waitForTable();
  }
}

// Show the table from the link, or the example table, straight away.
restoreFromUrl();
