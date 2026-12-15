import { cellWidth, colorAt, compactNumber, fitCellText, visibleRange } from './viewport.js';
import { currentTheme } from './theme.js';

/**
 * Draws the multiplication table onto a canvas.
 *
 * The table is never stored: a cell's value is p[row] * p[col], computed only
 * for cells on screen, from a prime source (see primeSource.js). Two modes:
 *  - zoomed in (cells >= PIXEL_MODE_BELOW px): one rounded tile per visible
 *    cell, with its product centred once it fits;
 *  - zoomed out: one colour per screen pixel, a heat map of the whole table,
 *    so even a trillion-by-trillion table draws in constant time.
 */

const PIXEL_MODE_BELOW = 3;
const TILES_FROM = 12;
const NUMBERS_FROM = 22;
const ROW_LABEL_SPACING = 28;
const LABEL_GAP = 12;
const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
const PRIME_FONT = `500 13px ${MONO}`;
const INDEX_FONT = `500 10px ${MONO}`;

/** "#5" for the 5th prime (i = 4). */
const indexLabel = (i) => `#${(i + 1).toLocaleString('en-US')}`;

export class TableRenderer {
  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.source = null;
    this.labelWidth = 0;
    this.headerWidth = 56;
    this.headerHeight = 44;
    this.setTheme(currentTheme());
  }

  /** Switches colours (light or dark, see theme.js) and precomputes the 256-colour heat-map palette. */
  setTheme(theme) {
    this.theme = theme;
    this.palette = new Uint8ClampedArray(256 * 3);
    this.paletteCss = [];
    for (let i = 0; i < 256; i++) {
      const rgb = colorAt(i / 255, theme.gradient);
      this.palette.set(rgb, i * 3);
      this.paletteCss.push(`rgb(${rgb.join(',')})`);
    }
  }

  /** Sets the prime source and sizes the row header to fit the largest label. */
  setSource(source) {
    this.source = source;
    this.ctx.font = PRIME_FONT;
    // Size for the exact form of the largest prime, even while only its estimate is known.
    const widest = Math.round(source.approx(source.n - 1) * 1.001).toLocaleString('en-US');
    this.labelWidth = this.ctx.measureText(widest).width;
    this.ctx.font = INDEX_FONT;
    this.labelWidth = Math.max(this.labelWidth, this.ctx.measureText(indexLabel(source.n - 1)).width);
    this.headerWidth = Math.ceil(this.labelWidth + 28);
  }

  /** Header text for row/column i: the exact prime, or ≈ an estimate while it loads. */
  label(i) {
    const exact = this.source.get(i);
    if (exact !== undefined) return exact.toLocaleString('en-US');
    return `≈${compactNumber(this.source.approx(i))}`;
  }

  /**
   * Position on the colour scale for each index in [first, last]:
   * sqrt(p / largest), so scale[row] * scale[col] = sqrt(product / largest product).
   */
  scales(first, last) {
    const { source } = this;
    const out = new Float64Array(Math.max(0, last - first + 1));
    for (let i = first; i <= last; i++) out[i - first] = Math.sqrt(source.approx(i) / source.largest);
    return out;
  }

  /**
   * @param {object} view see viewport.js
   * @param {{row: number, col: number} | null} hover
   * @param {number} dpr device pixel ratio
   */
  draw(view, hover, dpr) {
    const { ctx } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = this.theme.frame;
    ctx.fillRect(0, 0, this.canvas.width / dpr, this.canvas.height / dpr);
    if (!this.source) return;

    const rows = visibleRange(view.offsetY, view.cellSize, view.height, view.n);
    const cols = visibleRange(view.offsetX, cellWidth(view), view.width, view.n);

    if (view.cellSize < PIXEL_MODE_BELOW) {
      this.drawPixels(view, hover);
    } else {
      ctx.save();
      ctx.translate(this.headerWidth, this.headerHeight);
      ctx.beginPath();
      ctx.rect(0, 0, view.width, view.height);
      ctx.clip();
      if (hover) this.drawCrosshair(view, hover);
      this.drawCells(view, rows, cols);
      if (hover) this.drawHoverOutlines(view, hover);
      ctx.restore();
    }

    this.drawHeaders(view, rows, cols, hover);
  }

  /** Zoomed in: one tile per visible cell, product centred when it fits. */
  drawCells(view, rows, cols) {
    const { ctx, source } = this;
    const size = view.cellSize;
    const wide = cellWidth(view);
    const tiles = size >= TILES_FROM;
    const gap = tiles ? Math.min(3, size * 0.06) : 0;
    const radius = tiles ? Math.min(6, size * 0.14) : 0;
    const inner = size - 2 * gap;
    const innerWide = wide - 2 * gap;
    const showNumbers = size >= NUMBERS_FROM;
    const maxFont = Math.min(22, Math.max(10, size * 0.24));
    let currentFont = 0;
    const rowScale = this.scales(rows.first, rows.last);
    const colScale = this.scales(cols.first, cols.last);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let r = rows.first; r <= rows.last; r++) {
      const y = r * size - view.offsetY + gap;
      const rowPrime = source.get(r);
      for (let c = cols.first; c <= cols.last; c++) {
        const x = c * wide - view.offsetX + gap;
        const t = rowScale[r - rows.first] * colScale[c - cols.first];
        const shade = Math.round(t * 255);
        ctx.fillStyle = this.paletteCss[shade];
        if (tiles) {
          ctx.beginPath();
          ctx.roundRect(x, y, innerWide, inner, radius);
          ctx.fill();
        } else {
          ctx.fillRect(x, y, wide, size);
        }

        if (r === c) {
          // The diagonal of squares p × p, which the table mirrors across.
          ctx.strokeStyle = this.theme.diagonal;
          ctx.lineWidth = tiles ? 1.5 : 1;
          ctx.beginPath();
          ctx.roundRect(x + 0.75, y + 0.75, innerWide - 1.5, inner - 1.5, radius);
          ctx.stroke();
        }

        const colPrime = source.get(c);
        if (showNumbers && rowPrime !== undefined && colPrime !== undefined) {
          const fit = fitCellText(rowPrime, colPrime, innerWide - 8, maxFont, 9.5, inner - 6);
          if (fit) {
            const fontSize = Math.floor(fit.fontSize * 2) / 2; // half-pixel steps: fewer font switches
            if (fontSize !== currentFont) {
              ctx.font = `500 ${fontSize}px ${MONO}`;
              currentFont = fontSize;
            }
            ctx.fillStyle = t >= this.theme.darkTextFrom ? this.theme.darkInk : this.theme.lightInk;
            const lineHeight = fontSize * 1.3;
            const top = y + inner / 2 - ((fit.lines.length - 1) * lineHeight) / 2 + 0.5;
            fit.lines.forEach((line, k) => ctx.fillText(line, x + innerWide / 2, top + k * lineHeight));
          }
        }
      }
    }
  }

  /** A soft band along the hovered row and column. */
  drawCrosshair(view, { row, col }) {
    const { ctx } = this;
    const size = view.cellSize;
    const wide = cellWidth(view);
    ctx.fillStyle = this.theme.crosshair;
    ctx.fillRect(0, row * size - view.offsetY, view.width, size);
    ctx.fillRect(col * wide - view.offsetX, 0, wide, view.height);
  }

  /** A ring on the hovered cell; a dashed ring on its mirror image across the diagonal. */
  drawHoverOutlines(view, { row, col }) {
    const { ctx } = this;
    const size = view.cellSize;
    const wide = cellWidth(view);
    const ring = (r, c) => {
      ctx.beginPath();
      ctx.roundRect(c * wide - view.offsetX + 1, r * size - view.offsetY + 1, wide - 2, size - 2, Math.min(7, size * 0.16));
      ctx.stroke();
    };
    ctx.lineWidth = 2;
    if (row !== col) {
      ctx.strokeStyle = this.theme.accent;
      ctx.setLineDash([4, 3]);
      ring(col, row);
      ctx.setLineDash([]);
    }
    ctx.strokeStyle = this.theme.hovered;
    ring(row, col);
    ctx.lineWidth = 1;
  }

  /**
   * Zoomed out: colour every pixel by the cell under it (a heat map).
   * Drawn at CSS-pixel resolution and scaled up: on a Retina screen that is
   * 4x fewer pixels to compute per frame, and a heat map loses nothing by it.
   */
  drawPixels(view, hover) {
    const { ctx } = this;
    const dpr = 1;
    const width = Math.round(view.width);
    const height = Math.round(view.height);
    if (width <= 0 || height <= 0) return;

    if (this.image?.width !== width || this.image?.height !== height) {
      this.image = new ImageData(width, height);
      this.buffer = new OffscreenCanvas(width, height);
    }
    const image = this.image;
    const data = image.data;
    data.fill(0); // transparent where the (centred) table doesn't reach

    // Which cell each pixel column / row falls in (-1 outside the table).
    // Float64Array, not Int32Array: indices go up to a trillion.
    const wide = cellWidth(view);
    const cellIndex = (pixel, offset, size) => {
      const index = Math.floor((pixel / dpr + offset) / size);
      return index >= 0 && index < view.n ? index : -1;
    };
    const colOf = Float64Array.from({ length: width }, (_, x) => cellIndex(x, view.offsetX, wide));
    const rowOf = Float64Array.from({ length: height }, (_, y) => cellIndex(y, view.offsetY, view.cellSize));
    const scaleOf = (index) => (index < 0 ? 0 : Math.sqrt(this.source.approx(index) / this.source.largest));
    const colScale = Float64Array.from(colOf, scaleOf);
    const rowScale = Float64Array.from(rowOf, scaleOf);

    // A cell can be far smaller than a pixel here, so the crosshair and diagonal
    // are drawn through the pixels that contain them rather than matched by index.
    const pixelOf = (index, offset, size) => Math.floor((index * size - offset) * dpr);
    const hoverX = hover ? pixelOf(hover.col, view.offsetX, wide) : -1;
    const hoverY = hover ? pixelOf(hover.row, view.offsetY, view.cellSize) : -1;
    const diagonalTolerance = 0.5 / (view.cellSize * dpr);
    const palette = this.palette;
    const [accentR, accentG, accentB] = hexToRgb(this.theme.accent);

    for (let y = 0; y < height; y++) {
      const r = rowOf[y];
      if (r < 0) continue;
      const rowLit = Math.abs(y - hoverY) <= dpr / 2;
      for (let x = 0; x < width; x++) {
        const c = colOf[x];
        if (c < 0) continue;
        const p = (y * width + x) * 4;
        if (Math.abs(r - c) <= diagonalTolerance) {
          data[p] = accentR;
          data[p + 1] = accentG;
          data[p + 2] = accentB;
        } else {
          const i = Math.round(rowScale[y] * colScale[x] * 255) * 3;
          const lift = rowLit || Math.abs(x - hoverX) <= dpr / 2 ? this.theme.lift : 0;
          data[p] = palette[i] + lift;
          data[p + 1] = palette[i + 1] + lift;
          data[p + 2] = palette[i + 2] + lift;
        }
        data[p + 3] = 255;
      }
    }
    this.buffer.getContext('2d').putImageData(image, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.buffer, this.headerWidth, this.headerHeight, width, height);
  }

  /** Sticky header row and column with the primes; thinned out when zoomed out. */
  drawHeaders(view, rows, cols, hover) {
    const { ctx } = this;
    const size = view.cellSize;
    const wide = cellWidth(view);
    const { headerWidth: hw, headerHeight: hh } = this;
    // Label every k-th prime so labels never overlap, however far you zoom out.
    const colStep = Math.max(1, Math.ceil((this.labelWidth + LABEL_GAP) / wide));
    const rowStep = Math.max(1, Math.ceil(ROW_LABEL_SPACING / size));
    const colCentre = (c) => hw + c * wide - view.offsetX + wide / 2;
    const rowCentre = (r) => hh + r * size - view.offsetY + size / 2;

    ctx.fillStyle = this.theme.panel;
    ctx.fillRect(0, 0, hw + view.width, hh);
    ctx.fillRect(0, 0, hw, hh + view.height);
    ctx.fillStyle = this.theme.divider;
    ctx.fillRect(0, hh - 1, hw + view.width, 1);
    ctx.fillRect(hw - 1, 0, 1, hh + view.height);

    ctx.textBaseline = 'middle';

    /** A prime with its index in small print underneath. */
    const twoLines = (i, x, y) => {
      ctx.font = PRIME_FONT;
      ctx.fillText(this.label(i), x, y - 5.5);
      ctx.font = INDEX_FONT;
      ctx.globalAlpha = 0.8;
      ctx.fillText(indexLabel(i), x, y + 7.5);
      ctx.globalAlpha = 1;
    };

    const inStrip = (x, y, w, h, drawLabels) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      drawLabels();
      ctx.restore();
    };

    /** The hovered prime as a pill on top of the regular labels. */
    const pill = (i, cx, cy, align) => {
      ctx.font = PRIME_FONT;
      const primeWidth = ctx.measureText(this.label(i)).width;
      ctx.font = INDEX_FONT;
      const width = Math.max(primeWidth, ctx.measureText(indexLabel(i)).width) + 14;
      // A column's pill stays fully visible even when its column is half off screen.
      if (align === 'center') cx = Math.max(hw + width / 2 + 2, Math.min(cx, hw + view.width - width / 2 - 2));
      const left = align === 'right' ? hw - 8 - width : cx - width / 2;
      ctx.fillStyle = this.theme.accent;
      ctx.beginPath();
      ctx.roundRect(left, cy - 15, width, 30, 6);
      ctx.fill();
      ctx.fillStyle = this.theme.accentInk;
      twoLines(i, align === 'right' ? hw - 15 : cx, cy);
    };

    inStrip(hw, 0, view.width, hh - 1, () => {
      ctx.textAlign = 'center';
      ctx.fillStyle = this.theme.headerText;
      for (let c = Math.ceil(cols.first / colStep) * colStep; c <= cols.last; c += colStep) {
        twoLines(c, colCentre(c), hh / 2);
      }
      if (hover) pill(hover.col, colCentre(hover.col), hh / 2, 'center');
    });

    inStrip(0, hh, hw - 1, view.height, () => {
      ctx.textAlign = 'right';
      ctx.fillStyle = this.theme.headerText;
      for (let r = Math.ceil(rows.first / rowStep) * rowStep; r <= rows.last; r += rowStep) {
        twoLines(r, hw - 14, rowCentre(r));
      }
      if (hover) {
        ctx.textAlign = 'right';
        pill(hover.row, 0, rowCentre(hover.row), 'right');
      }
    });

    // Corner: a multiplication sign.
    ctx.fillStyle = this.theme.panel;
    ctx.fillRect(0, 0, hw - 1, hh - 1);
    ctx.strokeStyle = this.theme.accent;
    ctx.lineWidth = 1.75;
    ctx.lineCap = 'round';
    const cx = hw / 2;
    const cy = hh / 2;
    ctx.beginPath();
    ctx.moveTo(cx - 4, cy - 4);
    ctx.lineTo(cx + 4, cy + 4);
    ctx.moveTo(cx + 4, cy - 4);
    ctx.lineTo(cx - 4, cy + 4);
    ctx.stroke();
    ctx.lineWidth = 1;
  }
}

/** '#1d4ed8' → [29, 78, 216] */
function hexToRgb(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}
