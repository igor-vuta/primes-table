/**
 * Pure geometry and colour helpers for drawing the table on a canvas.
 * No DOM access here, so everything is unit-tested in Node.
 *
 * A "view" describes what part of the N x N body of the table is on screen:
 *   { n, cellSize, offsetX, offsetY, width, height }
 *   - n:          number of primes (the body is n x n cells)
 *   - cellSize:   size of one cell in CSS pixels (the zoom level)
 *   - offsetX/Y:  how far the body is scrolled, in pixels, from its top-left corner
 *   - width/height: size of the body area on screen, excluding the header row/column
 */

export const MAX_CELL_SIZE = 120;

/** Smallest cell size: the zoom at which the whole table fits on screen. */
export function fitCellSize(n, width, height) {
  return Math.min(width / n, height / n, MAX_CELL_SIZE);
}

/** Keeps the scroll offsets inside the table so you can't drag it off screen. */
export function clampView(view) {
  const cellSize = Math.min(Math.max(view.cellSize, fitCellSize(view.n, view.width, view.height)), MAX_CELL_SIZE);
  const total = view.n * cellSize;
  const clamp = (offset, length) => Math.min(Math.max(offset, 0), Math.max(total - length, 0));
  return {
    ...view,
    cellSize,
    offsetX: clamp(view.offsetX, view.width),
    offsetY: clamp(view.offsetY, view.height),
  };
}

/**
 * Index range of cells visible along one axis, inclusive.
 * Only these cells are drawn, so drawing cost depends on screen size, not on N.
 */
export function visibleRange(offset, cellSize, length, n) {
  const first = Math.max(0, Math.floor(offset / cellSize));
  const last = Math.min(n - 1, Math.floor((offset + length - 1e-9) / cellSize));
  return { first, last };
}

/**
 * Which body cell is under a point in body coordinates, or null outside the table.
 * @returns {{ row: number, col: number } | null}
 */
export function cellAt(view, x, y) {
  if (x < 0 || y < 0 || x >= view.width || y >= view.height) return null;
  const col = Math.floor((x + view.offsetX) / view.cellSize);
  const row = Math.floor((y + view.offsetY) / view.cellSize);
  if (row >= view.n || col >= view.n) return null;
  return { row, col };
}

/**
 * Zooms by `factor` while keeping the point under (anchorX, anchorY) fixed,
 * like zooming a map under the mouse cursor.
 */
export function zoomAt(view, factor, anchorX, anchorY) {
  const cellSize = view.cellSize * factor;
  const scale = cellSize / view.cellSize;
  return clampView({
    ...view,
    cellSize,
    offsetX: (view.offsetX + anchorX) * scale - anchorX,
    offsetY: (view.offsetY + anchorY) * scale - anchorY,
  });
}

/** Moves the view by a drag of (dx, dy) pixels. */
export function panBy(view, dx, dy) {
  return clampView({ ...view, offsetX: view.offsetX - dx, offsetY: view.offsetY - dy });
}

/**
 * Where a cell value sits on the colour scale, from 0 to 1.
 *
 * Uses a square-root scale: sqrt(a * b / max). A linear scale would paint
 * almost everything dark, a log scale almost everything bright; the square
 * root spreads the values out and shows the table's curved bands of equal
 * products (hyperbolas a * b = constant).
 */
export function colorScale(value, maxValue) {
  return Math.sqrt(Math.min(Math.max(value / maxValue, 0), 1));
}

const GRADIENT = [
  [24, 33, 74],
  [27, 128, 140],
  [242, 181, 68],
];

/**
 * Colour at position t (0–1) on the gradient: deep navy, teal, warm amber.
 * @returns {[number, number, number]} RGB, 0–255
 */
export function colorAt(t) {
  const scaled = Math.min(Math.max(t, 0), 1) * (GRADIENT.length - 1);
  const i = Math.min(Math.floor(scaled), GRADIENT.length - 2);
  const local = scaled - i;
  return GRADIENT[i].map((from, channel) => Math.round(from + (GRADIENT[i + 1][channel] - from) * local));
}

/**
 * Text for a cell: the full number with thousands separators if it fits in
 * `maxChars`, otherwise a compact form (12.3K, 4.5M, 1.1B), or '' if not even that fits.
 */
export function formatCell(value, maxChars) {
  const full = value.toLocaleString('en-US');
  if (full.length <= maxChars) return full;
  const compact = new Intl.NumberFormat('en-US', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
  return compact.length <= maxChars ? compact : '';
}
