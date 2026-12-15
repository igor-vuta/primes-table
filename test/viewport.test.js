import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_CELL_SIZE,
  cellAt,
  clampView,
  colorAt,
  colorScale,
  fitCellSize,
  formatCell,
  panBy,
  visibleRange,
  zoomAt,
} from '../public/js/viewport.js';

const baseView = { n: 100, cellSize: 20, offsetX: 0, offsetY: 0, width: 400, height: 300 };

describe('fitCellSize', () => {
  it('fits the whole table in the shorter side', () => {
    assert.equal(fitCellSize(100, 400, 300), 3);
    assert.equal(fitCellSize(10_000, 800, 800), 0.08);
  });

  it('never exceeds the maximum cell size', () => {
    assert.equal(fitCellSize(1, 1000, 1000), MAX_CELL_SIZE);
  });
});

describe('clampView', () => {
  it('keeps offsets inside the table', () => {
    const view = clampView({ ...baseView, offsetX: -50, offsetY: 99_999 });
    assert.equal(view.offsetX, 0);
    assert.equal(view.offsetY, 100 * 20 - 300);
  });

  it('pins offsets to 0 when the whole table fits', () => {
    const view = clampView({ ...baseView, n: 5, offsetX: 30, offsetY: 30 });
    assert.equal(view.offsetX, 0);
    assert.equal(view.offsetY, 0);
  });

  it('limits zoom between fit-all and the maximum', () => {
    assert.equal(clampView({ ...baseView, cellSize: 0.01 }).cellSize, 3);
    assert.equal(clampView({ ...baseView, cellSize: 1000 }).cellSize, MAX_CELL_SIZE);
  });
});

describe('visibleRange', () => {
  it('covers exactly the cells on screen', () => {
    assert.deepEqual(visibleRange(0, 20, 400, 100), { first: 0, last: 19 });
    assert.deepEqual(visibleRange(30, 20, 400, 100), { first: 1, last: 21 });
  });

  it('stops at the last cell', () => {
    assert.deepEqual(visibleRange(1700, 20, 400, 100), { first: 85, last: 99 });
  });

  it('stays small however large N is', () => {
    const { first, last } = visibleRange(5_000_000, 20, 400, 1_000_000);
    assert.equal(last - first, 19);
  });
});

describe('cellAt', () => {
  it('maps a point to row and column', () => {
    assert.deepEqual(cellAt(baseView, 0, 0), { row: 0, col: 0 });
    assert.deepEqual(cellAt(baseView, 45, 21), { row: 1, col: 2 });
  });

  it('accounts for scrolling', () => {
    assert.deepEqual(cellAt({ ...baseView, offsetX: 200, offsetY: 100 }, 5, 5), { row: 5, col: 10 });
  });

  it('returns null outside the body or past the last cell', () => {
    assert.equal(cellAt(baseView, -1, 5), null);
    assert.equal(cellAt(baseView, 5, 300), null);
    assert.equal(cellAt({ ...baseView, n: 3 }, 100, 5), null);
  });
});

describe('zoomAt', () => {
  it('keeps the cell under the cursor in place', () => {
    const start = { ...baseView, offsetX: 400, offsetY: 400 };
    const before = cellAt(start, 123, 77);
    const zoomed = zoomAt(start, 2, 123, 77);
    assert.equal(zoomed.cellSize, 40);
    assert.deepEqual(cellAt(zoomed, 123, 77), before);
  });

  it('respects zoom limits', () => {
    assert.equal(zoomAt(baseView, 0.0001, 0, 0).cellSize, 3);
    assert.equal(zoomAt(baseView, 1000, 0, 0).cellSize, MAX_CELL_SIZE);
  });
});

describe('panBy', () => {
  it('moves opposite to the drag and stays in bounds', () => {
    const view = panBy({ ...baseView, offsetX: 100, offsetY: 100 }, 30, -20);
    assert.equal(view.offsetX, 70);
    assert.equal(view.offsetY, 120);
    assert.equal(panBy(baseView, 500, 500).offsetX, 0);
  });
});

describe('colorScale', () => {
  it('maps the largest value to 1 on a square-root scale', () => {
    assert.equal(colorScale(841, 841), 1);
    assert.equal(colorScale(2500, 10_000), 0.5);
  });

  it('clamps out-of-range values', () => {
    assert.equal(colorScale(1e12, 10_000), 1);
    assert.equal(colorScale(-1, 10_000), 0);
  });
});

describe('colorAt', () => {
  it('runs from navy through teal to amber', () => {
    assert.deepEqual(colorAt(0), [24, 33, 74]);
    assert.deepEqual(colorAt(0.5), [27, 128, 140]);
    assert.deepEqual(colorAt(1), [242, 181, 68]);
  });

  it('blends between stops and clamps outside 0–1', () => {
    assert.deepEqual(colorAt(0.25), [26, 81, 107]);
    assert.deepEqual(colorAt(-3), colorAt(0));
    assert.deepEqual(colorAt(7), colorAt(1));
  });
});

describe('formatCell', () => {
  it('shows the full number when it fits', () => {
    assert.equal(formatCell(25, 4), '25');
    assert.equal(formatCell(10_967, 6), '10,967');
  });

  it('falls back to a compact form, then to nothing', () => {
    assert.equal(formatCell(10_967_871_441, 6), '11B');
    assert.equal(formatCell(10_967, 2), '');
  });
});
