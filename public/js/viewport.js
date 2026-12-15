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

export const MAX_CELL_SIZE = 240;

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

/** Heat-map stops (see DESIGN.md): slate, deep teal, sage, accent gold. */
const GRADIENT = [
  [32, 38, 52],
  [46, 93, 104],
  [92, 143, 122],
  [232, 176, 75],
];

/**
 * Colour at position t (0–1) on the heat-map gradient.
 * @returns {[number, number, number]} RGB, 0–255
 */
export function colorAt(t) {
  const scaled = Math.min(Math.max(t, 0), 1) * (GRADIENT.length - 1);
  const i = Math.min(Math.floor(scaled), GRADIENT.length - 2);
  const local = scaled - i;
  return GRADIENT[i].map((from, channel) => Math.round(from + (GRADIENT[i + 1][channel] - from) * local));
}

/** Text on the bright end of the scale switches to dark ink to keep contrast. */
export const DARK_TEXT_FROM = 0.78;

const compactFormat = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });

/**
 * A number in at most a few characters: 12.3K, 4.5M, 1.1B, 820T, then 6.4e22.
 * @param {number} value
 */
export function compactNumber(value) {
  if (value < 1e15) return compactFormat.format(value);
  return value.toExponential(1).replace('e+', 'e');
}

/**
 * The exact product of two primes with thousands separators.
 * Above 2^53 plain numbers lose precision, so those products use BigInt.
 */
export function exactProduct(a, b) {
  const product = a * b;
  if (Number.isSafeInteger(product)) return product.toLocaleString('en-US');
  return (BigInt(a) * BigInt(b)).toLocaleString('en-US');
}

/**
 * Text for the cell a × b: the exact product if it fits in `maxChars`,
 * otherwise a compact form (11B, 6.4e22), then a shorter one (6e22),
 * or '' if not even that fits.
 */
export function formatCell(a, b, maxChars) {
  return cellTexts(a, b).find((text) => text.length <= maxChars) ?? '';
}

/** Ways to write a × b, longest and most exact first: 10,967, 11K, 1e4. */
export function cellTexts(a, b) {
  const value = a * b;
  const texts = [exactProduct(a, b), compactNumber(value), value.toExponential(0).replace('e+', 'e')];
  return [...new Set(texts)];
}

/**
 * Splits "519,920,418,208,293,453,121" into `count` lines at the commas:
 * ["519,920,418,", "208,293,453,", "121"]. Null if there are too few groups.
 */
export function splitAtCommas(text, count) {
  if (count === 1) return [text];
  const groups = text.split(',');
  if (groups.length < count) return null;
  const perLine = Math.ceil(groups.length / count);
  const lines = [];
  for (let i = 0; i < groups.length; i += perLine) {
    const last = i + perLine >= groups.length;
    lines.push(groups.slice(i, i + perLine).join(',') + (last ? '' : ','));
  }
  return lines;
}

/**
 * The most exact text for a × b that fits a cell, and its font size.
 * Tries the exact product first, on up to three lines and shrinking the font
 * down to `minFont`, before falling back to compact forms.
 * Monospace digits are about 0.6 em wide; lines are 1.3 em apart.
 *
 * @returns {{ lines: string[], fontSize: number } | null}
 */
export function fitCellText(a, b, width, maxFont, minFont = 9.5, height = width) {
  for (const text of cellTexts(a, b)) {
    for (let count = 1; count <= 3; count++) {
      const lines = splitAtCommas(text, count);
      if (!lines) break;
      const longest = Math.max(...lines.map((line) => line.length));
      const fontSize = Math.min(maxFont, width / (longest * 0.6), height / (lines.length * 1.3));
      if (fontSize >= minFont) return { lines, fontSize };
    }
  }
  return null;
}
