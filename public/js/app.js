import { TableRenderer } from './renderer.js';
import { cellAt, clampView, fitCellSize, panBy, zoomAt } from './viewport.js';

const READABLE_CELL_SIZE = 56;
const ZOOM_STEP = 1.5;

const form = document.querySelector('#controls');
const input = document.querySelector('#n');
const status = document.querySelector('#status');
const info = document.querySelector('#info');
const stage = document.querySelector('#stage');
const canvas = document.querySelector('#table');

const renderer = new TableRenderer(canvas);
let view = null;
let hover = null;
let primes = [];
let frameRequested = false;

// --- Loading primes --------------------------------------------------------

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const params = new URLSearchParams(new FormData(form));
  status.textContent = 'Generating…';
  status.classList.remove('error');

  try {
    const res = await fetch(`/api/primes?${params}`);
    const body = await res.json();
    if (!res.ok) throw new Error(body.error);
    showTable(body);
  } catch (error) {
    status.textContent = error.message;
    status.classList.add('error');
  }
});

function showTable({ primes: loaded, elapsedMs, mode, algorithm }) {
  primes = loaded;
  renderer.setPrimes(primes);
  const n = primes.length;
  const largest = primes.at(-1) ** 2;
  status.textContent =
    `${n.toLocaleString('en-US')} ${mode === 'random' ? 'random' : 'first'} primes ` +
    `via ${algorithm === 'sieve' ? 'Sieve of Eratosthenes' : 'trial division'} in ${elapsedMs} ms · ` +
    `${(n * n).toLocaleString('en-US')} cells · largest ${largest.toLocaleString('en-US')}`;

  const { width, height } = bodySize();
  const fit = fitCellSize(n, width, height);
  view = clampView({
    n,
    width,
    height,
    cellSize: fit >= READABLE_CELL_SIZE ? fit : READABLE_CELL_SIZE,
    offsetX: 0,
    offsetY: 0,
  });
  hover = null;
  describeHover();
  requestDraw();
}

// --- Drawing ---------------------------------------------------------------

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
    if (view) renderer.draw(view, hover, window.devicePixelRatio || 1);
  });
}

new ResizeObserver(() => {
  const dpr = window.devicePixelRatio || 1;
  const rect = stage.getBoundingClientRect();
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  canvas.style.width = `${rect.width}px`;
  canvas.style.height = `${rect.height}px`;
  if (view) view = clampView({ ...view, ...bodySize() });
  requestDraw();
}).observe(stage);

// --- Interaction: zoom, pan, hover ------------------------------------------

/** Pointer position relative to the table body (excluding headers). */
function bodyPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: event.clientX - rect.left - renderer.headerWidth,
    y: event.clientY - rect.top - renderer.headerHeight,
  };
}

function zoom(factor, anchor = { x: view.width / 2, y: view.height / 2 }) {
  if (!view) return;
  view = zoomAt(view, factor, anchor.x, anchor.y);
  requestDraw();
}

canvas.addEventListener(
  'wheel',
  (event) => {
    if (!view) return;
    event.preventDefault();
    zoom(Math.exp(-event.deltaY * 0.002), bodyPoint(event));
  },
  { passive: false },
);

let drag = null;
canvas.addEventListener('pointerdown', (event) => {
  if (!view) return;
  drag = { x: event.clientX, y: event.clientY };
  canvas.setPointerCapture(event.pointerId);
  canvas.classList.add('dragging');
});

canvas.addEventListener('pointermove', (event) => {
  if (!view) return;
  if (drag) {
    view = panBy(view, event.clientX - drag.x, event.clientY - drag.y);
    drag = { x: event.clientX, y: event.clientY };
  }
  const { x, y } = bodyPoint(event);
  const next = cellAt(view, x, y);
  if (next?.row !== hover?.row || next?.col !== hover?.col) {
    hover = next;
    describeHover();
  }
  requestDraw();
});

const endDrag = () => {
  drag = null;
  canvas.classList.remove('dragging');
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('pointerleave', () => {
  hover = null;
  describeHover();
  requestDraw();
});

canvas.addEventListener('keydown', (event) => {
  if (!view) return;
  const step = Math.max(view.cellSize, 40);
  const moves = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
  if (moves[event.key]) {
    view = panBy(view, ...moves[event.key]);
  } else if (event.key === '+' || event.key === '=') {
    view = zoomAt(view, ZOOM_STEP, view.width / 2, view.height / 2);
  } else if (event.key === '-') {
    view = zoomAt(view, 1 / ZOOM_STEP, view.width / 2, view.height / 2);
  } else {
    return;
  }
  event.preventDefault();
  requestDraw();
});

document.querySelector('#zoom-in').addEventListener('click', () => zoom(ZOOM_STEP));
document.querySelector('#zoom-out').addEventListener('click', () => zoom(1 / ZOOM_STEP));
document.querySelector('#zoom-fit').addEventListener('click', () => zoom(0));

function describeHover() {
  if (!hover) {
    info.textContent = primes.length
      ? 'Hover a cell · scroll to zoom · drag to move'
      : 'Enter N and press Generate';
    return;
  }
  const a = primes[hover.row].toLocaleString('en-US');
  const b = primes[hover.col].toLocaleString('en-US');
  const product = (primes[hover.row] * primes[hover.col]).toLocaleString('en-US');
  info.textContent =
    hover.row === hover.col
      ? `${a}² = ${product} · on the diagonal of squares`
      : `${a} × ${b} = ${product} · its mirror ${b} × ${a} is outlined in amber`;
}

// Show the example table straight away.
form.requestSubmit();
