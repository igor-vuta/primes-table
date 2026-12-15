import { colorAt, formatCell, visibleRange } from './viewport.js';

/**
 * Draws the multiplication table onto a canvas.
 *
 * The table is never stored: a cell's value is primes[row] * primes[col],
 * computed only for cells that are on screen. Two drawing modes:
 *  - zoomed in  (cells >= PIXEL_MODE_BELOW px): one rectangle per visible cell,
 *    with grid lines and numbers once they fit;
 *  - zoomed out (smaller cells): one colour per screen pixel, a heat map of
 *    the whole table, so even N = 1,000,000 draws in constant time.
 */

const PIXEL_MODE_BELOW = 3;
const GRID_FROM = 8;
const NUMBERS_FROM = 18;
const ROW_LABEL_SPACING = 28;
const LABEL_GAP = 14;
const FONT = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const THEME = {
  background: '#0d1124',
  header: '#151b38',
  headerText: '#9aa6d6',
  headerActive: '#f2b544',
  grid: 'rgba(13, 17, 36, 0.55)',
  cellText: 'rgba(255, 255, 255, 0.92)',
  crosshair: 'rgba(255, 255, 255, 0.16)',
  hovered: '#ffffff',
  mirror: '#f2b544',
  diagonal: 'rgba(255, 255, 255, 0.9)',
};

/** 256 precomputed colours so the per-pixel loop does no allocation. */
const PALETTE = new Uint8ClampedArray(256 * 3);
for (let i = 0; i < 256; i++) PALETTE.set(colorAt(i / 255), i * 3);

/**
 * Palette offset for a cell. scale[k] = sqrt(primes[k] / largestPrime), so
 * scale[row] * scale[col] = sqrt(product / largestProduct): the same square-root
 * scale as colorScale() in viewport.js, without computing the product.
 */
function paletteOffset(scale, row, col) {
  return Math.round(scale[row] * scale[col] * 255) * 3;
}

export class TableRenderer {
  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.primes = [];
    this.scale = new Float64Array(0);
    this.labelWidth = 0;
    this.headerWidth = 48;
    this.headerHeight = 30;
  }

  /** Sets the primes to draw and sizes the header column to fit the largest one. */
  setPrimes(primes) {
    const largest = primes.at(-1);
    this.primes = primes;
    this.scale = Float64Array.from(primes, (p) => Math.sqrt(p / largest));
    this.ctx.font = `600 12px ${FONT}`;
    this.labelWidth = this.ctx.measureText(largest.toLocaleString('en-US')).width;
    this.headerWidth = Math.ceil(this.labelWidth + 20);
  }

  /**
   * @param {object} view see viewport.js
   * @param {{row: number, col: number} | null} hover
   * @param {number} dpr device pixel ratio
   */
  draw(view, hover, dpr) {
    const { ctx } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = THEME.background;
    ctx.fillRect(0, 0, this.canvas.width / dpr, this.canvas.height / dpr);
    if (this.primes.length === 0) return;

    const rows = visibleRange(view.offsetY, view.cellSize, view.height, view.n);
    const cols = visibleRange(view.offsetX, view.cellSize, view.width, view.n);

    if (view.cellSize < PIXEL_MODE_BELOW) {
      this.drawPixels(view, hover, dpr);
    } else {
      ctx.save();
      ctx.translate(this.headerWidth, this.headerHeight);
      ctx.beginPath();
      ctx.rect(0, 0, view.width, view.height);
      ctx.clip();
      this.drawCells(view, rows, cols);
      this.drawDiagonal(view, rows, cols);
      if (hover) this.drawHover(view, hover);
      ctx.restore();
    }

    this.drawHeaders(view, rows, cols, hover);
  }

  /** Zoomed in: one rectangle per visible cell, numbers when they fit. */
  drawCells(view, rows, cols) {
    const { ctx, primes, scale } = this;
    const size = view.cellSize;
    const showGrid = size >= GRID_FROM;
    const showNumbers = size >= NUMBERS_FROM;
    const fontSize = Math.min(15, Math.max(10, size * 0.32));
    const maxChars = Math.floor((size - 6) / (fontSize * 0.62));

    ctx.font = `500 ${fontSize}px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    for (let r = rows.first; r <= rows.last; r++) {
      const y = r * size - view.offsetY;
      for (let c = cols.first; c <= cols.last; c++) {
        const x = c * size - view.offsetX;
        const i = paletteOffset(scale, r, c);
        ctx.fillStyle = `rgb(${PALETTE[i]},${PALETTE[i + 1]},${PALETTE[i + 2]})`;
        ctx.fillRect(x, y, size, size);
        if (showGrid) {
          ctx.strokeStyle = THEME.grid;
          ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
        }
        if (showNumbers) {
          const text = formatCell(primes[r] * primes[c], maxChars);
          if (text) {
            ctx.fillStyle = THEME.cellText;
            ctx.fillText(text, x + size - 6, y + size / 2);
          }
        }
      }
    }
  }

  /** Outlines the diagonal of squares (p x p), which the table mirrors across. */
  drawDiagonal(view, rows, cols) {
    const { ctx } = this;
    const size = view.cellSize;
    const first = Math.max(rows.first, cols.first);
    const last = Math.min(rows.last, cols.last);
    ctx.strokeStyle = THEME.diagonal;
    ctx.lineWidth = size >= GRID_FROM ? 1.5 : 1;
    for (let k = first; k <= last; k++) {
      ctx.strokeRect(k * size - view.offsetX + 1, k * size - view.offsetY + 1, size - 2, size - 2);
    }
    ctx.lineWidth = 1;
  }

  /** Crosshair through the hovered cell, plus its mirror image across the diagonal. */
  drawHover(view, { row, col }) {
    const { ctx } = this;
    const size = view.cellSize;
    const x = col * size - view.offsetX;
    const y = row * size - view.offsetY;
    ctx.fillStyle = THEME.crosshair;
    ctx.fillRect(0, y, view.width, size);
    ctx.fillRect(x, 0, size, view.height);

    ctx.lineWidth = 2;
    if (row !== col) {
      ctx.strokeStyle = THEME.mirror;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(row * size - view.offsetX + 1, col * size - view.offsetY + 1, size - 2, size - 2);
      ctx.setLineDash([]);
    }
    ctx.strokeStyle = THEME.hovered;
    ctx.strokeRect(x + 1, y + 1, size - 2, size - 2);
    ctx.lineWidth = 1;
  }

  /** Zoomed out: colour every screen pixel by the cell under it (a heat map). */
  drawPixels(view, hover, dpr) {
    const { ctx, scale } = this;
    const width = Math.round(view.width * dpr);
    const height = Math.round(view.height * dpr);
    if (width <= 0 || height <= 0) return;

    const image = ctx.createImageData(width, height);
    const data = image.data;

    // A cell can be far smaller than a pixel here, so the crosshair is drawn
    // through the pixel that contains the hovered cell rather than matched by index.
    const pixelOf = (index, offset) => Math.floor((index * view.cellSize - offset) * dpr);
    const hoverX = hover ? pixelOf(hover.col, view.offsetX) : -1;
    const hoverY = hover ? pixelOf(hover.row, view.offsetY) : -1;
    // One pixel spans many cells; light it as diagonal if the diagonal passes through it.
    const diagonalTolerance = 0.5 / (view.cellSize * dpr);

    // Which cell each pixel column / row falls in (-1 past the end of the table).
    const cellIndex = (pixel, offset) => {
      const index = Math.floor((pixel / dpr + offset) / view.cellSize);
      return index < view.n ? index : -1;
    };
    const colOf = Int32Array.from({ length: width }, (_, x) => cellIndex(x, view.offsetX));
    const rowOf = Int32Array.from({ length: height }, (_, y) => cellIndex(y, view.offsetY));

    for (let y = 0; y < height; y++) {
      const r = rowOf[y];
      if (r < 0) break;
      const rowLit = Math.abs(y - hoverY) <= dpr / 2;
      for (let x = 0; x < width; x++) {
        const c = colOf[x];
        if (c < 0) break;
        const p = (y * width + x) * 4;
        const i = paletteOffset(scale, r, c);
        const lift = Math.abs(r - c) <= diagonalTolerance ? 90 : rowLit || Math.abs(x - hoverX) <= dpr / 2 ? 70 : 0;
        data[p] = PALETTE[i] + lift;
        data[p + 1] = PALETTE[i + 1] + lift;
        data[p + 2] = PALETTE[i + 2] + lift;
        data[p + 3] = 255;
      }
    }
    ctx.putImageData(image, Math.round(this.headerWidth * dpr), Math.round(this.headerHeight * dpr));
  }

  /** Sticky header row and column with the primes; thinned out when zoomed out. */
  drawHeaders(view, rows, cols, hover) {
    const { ctx, primes } = this;
    const size = view.cellSize;
    const { headerWidth: hw, headerHeight: hh } = this;
    // Label every k-th prime so labels never overlap, however far you zoom out.
    const colStep = Math.max(1, Math.ceil((this.labelWidth + LABEL_GAP) / size));
    const rowStep = Math.max(1, Math.ceil(ROW_LABEL_SPACING / size));

    ctx.fillStyle = THEME.header;
    ctx.fillRect(0, 0, hw + view.width, hh);
    ctx.fillRect(0, 0, hw, hh + view.height);

    ctx.font = `600 12px ${FONT}`;
    ctx.textBaseline = 'middle';
    const colCentre = (c) => hw + c * size - view.offsetX + size / 2;
    const rowCentre = (r) => hh + r * size - view.offsetY + size / 2;

    const text = (k) => primes[k].toLocaleString('en-US');
    const inStrip = (x, y, w, h, drawLabels) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      drawLabels();
      ctx.restore();
    };

    // Column header: every colStep-th prime, then the hovered one on a patch on top.
    inStrip(hw, 0, view.width, hh, () => {
      ctx.textAlign = 'center';
      ctx.fillStyle = THEME.headerText;
      for (let c = Math.ceil(cols.first / colStep) * colStep; c <= cols.last; c += colStep) {
        ctx.fillText(text(c), colCentre(c), hh / 2);
      }
      if (hover) {
        const patch = ctx.measureText(text(hover.col)).width + LABEL_GAP;
        ctx.fillStyle = THEME.header;
        ctx.fillRect(colCentre(hover.col) - patch / 2, 0, patch, hh);
        ctx.fillStyle = THEME.headerActive;
        ctx.fillText(text(hover.col), colCentre(hover.col), hh / 2);
      }
    });

    // Row header, same idea.
    inStrip(0, hh, hw, view.height, () => {
      ctx.textAlign = 'right';
      ctx.fillStyle = THEME.headerText;
      for (let r = Math.ceil(rows.first / rowStep) * rowStep; r <= rows.last; r += rowStep) {
        ctx.fillText(text(r), hw - 10, rowCentre(r));
      }
      if (hover) {
        ctx.fillStyle = THEME.header;
        ctx.fillRect(0, rowCentre(hover.row) - ROW_LABEL_SPACING / 2, hw, ROW_LABEL_SPACING);
        ctx.fillStyle = THEME.headerActive;
        ctx.fillText(text(hover.row), hw - 10, rowCentre(hover.row));
      }
    });

    ctx.fillStyle = THEME.header;
    ctx.fillRect(0, 0, hw, hh);
    ctx.fillStyle = THEME.headerText;
    ctx.textAlign = 'center';
    ctx.fillText('×', hw / 2, hh / 2);
  }
}
