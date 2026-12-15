import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_CELL_SIZE,
  cellAt,
  cellWidth,
  clampView,
  colorAt,
  colorScale,
  cellTexts,
  compactNumber,
  fitCellText,
  splitAtCommas,
  exactProduct,
  fillAspect,
  showsWholeTable,
  fitCellSize,
  formatCell,
  panBy,
  visibleRange,
  zoomAt,
} from '../../public/deep-page/viewport.js';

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

  it('centres a table that is smaller than the screen, whatever the offsets were', () => {
    // 5 cells can't be smaller than 60 px here (300 px high / 5), so the table is 300 x 300 on a 400 x 300 body.
    const view = clampView({ ...baseView, n: 5, offsetX: 30, offsetY: 30 });
    assert.equal(view.cellSize, 60);
    assert.equal(view.offsetX, -50); // 50 px of margin on each side
    assert.equal(view.offsetY, 0);
  });

  it('limits zoom between fit-all and the maximum', () => {
    assert.equal(clampView({ ...baseView, cellSize: 0.01 }).cellSize, 3);
    assert.equal(clampView({ ...baseView, cellSize: 1000 }).cellSize, MAX_CELL_SIZE);
  });
});

describe('wide cells', () => {
  it('stretches a small table to fill a wide body, and reads cells back from it', () => {
    const aspect = fillAspect(900, 500);
    assert.equal(aspect, 1.8);
    const view = clampView({ n: 10, width: 900, height: 500, aspect, cellSize: 0, offsetX: 0, offsetY: 0 });
    assert.equal(view.cellSize, 50);
    assert.equal(cellWidth(view), 90);
    assert.deepEqual([view.offsetX, view.offsetY], [0, 0]);
    assert.deepEqual(cellAt(view, 899, 499), { row: 9, col: 9 });
    assert.deepEqual(cellAt(view, 95, 45), { row: 0, col: 1 });
  });

  it('never stretches cells too far either way', () => {
    assert.equal(fillAspect(300, 400), 0.75);
    assert.equal(fillAspect(300, 600), 0.6);
    assert.equal(fillAspect(3000, 100), 2.2);
    assert.equal(fillAspect(300, 0), 1);
  });
});

describe('showsWholeTable', () => {
  it('is true only when both sides fit', () => {
    assert.equal(showsWholeTable({ ...baseView, cellSize: 3 }), true);
    assert.equal(showsWholeTable({ ...baseView, cellSize: 4 }), false);
    assert.equal(showsWholeTable({ ...baseView, cellSize: 3, aspect: 2 }), false);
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
    // In the margin left of a centred table.
    assert.equal(cellAt({ ...baseView, n: 3, offsetX: -50 }, 10, 5), null);
    assert.deepEqual(cellAt({ ...baseView, n: 3, offsetX: -50 }, 55, 5), { row: 0, col: 0 });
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

  it('does not move the table when it is already at the zoom limit', () => {
    const start = { ...baseView, cellSize: MAX_CELL_SIZE, offsetX: 1000, offsetY: 1000 };
    assert.deepEqual(zoomAt(start, 1.5, 200, 150), start);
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
  const gradient = [
    [0, 0, 0],
    [30, 60, 90],
    [255, 255, 255],
  ];

  it('hits each stop exactly', () => {
    assert.deepEqual(colorAt(0, gradient), [0, 0, 0]);
    assert.deepEqual(colorAt(0.5, gradient), [30, 60, 90]);
    assert.deepEqual(colorAt(1, gradient), [255, 255, 255]);
  });

  it('blends between stops and clamps outside 0–1', () => {
    assert.deepEqual(colorAt(0.25, gradient), [15, 30, 45]);
    assert.deepEqual(colorAt(-3, gradient), colorAt(0, gradient));
    assert.deepEqual(colorAt(7, gradient), colorAt(1, gradient));
  });
});

describe('compactNumber', () => {
  it('uses K/M/B/T, then scientific notation', () => {
    assert.equal(compactNumber(12_345), '12.3K');
    assert.equal(compactNumber(10_967_871_441), '11B');
    assert.equal(compactNumber(8.2e14), '820T');
    assert.equal(compactNumber(6.4e22), '6.4e22');
  });
});

describe('exactProduct', () => {
  it('formats safe products directly', () => {
    assert.equal(exactProduct(104_723, 104_729), '10,967,535,067');
  });

  it('uses BigInt beyond 2^53', () => {
    assert.equal(exactProduct(29_996_224_275_833, 29_996_224_275_833), '899,773,470,806,072,985,267,843,889');
  });
});

describe('splitAtCommas', () => {
  it('splits digit groups evenly across lines', () => {
    assert.deepEqual(splitAtCommas('10,967', 1), ['10,967']);
    assert.deepEqual(splitAtCommas('519,920,418,208,293,453,121', 3), ['519,920,418,', '208,293,453,', '121']);
    assert.deepEqual(splitAtCommas('1,234,567', 2), ['1,234,', '567']);
  });

  it('gives up when there are fewer groups than lines', () => {
    assert.equal(splitAtCommas('25', 2), null);
  });
});

describe('cellTexts', () => {
  it('lists the exact product first, then shorter forms', () => {
    assert.deepEqual(cellTexts(104_723, 104_729), ['10,967,535,067', '11B', '1e10']);
  });

  it('gives the same answer for a × b and b × a, from the cache', () => {
    assert.equal(cellTexts(7, 11), cellTexts(11, 7));
  });
});

describe('fitCellText', () => {
  it('keeps the exact number at full size when it fits', () => {
    assert.deepEqual(fitCellText(5, 5, 50, 15), { lines: ['25'], fontSize: 15 });
  });

  it('shrinks the font before dropping precision', () => {
    const fit = fitCellText(104_723, 104_729, 100, 15);
    assert.deepEqual(fit.lines, ['10,967,535,067']);
    assert.ok(fit.fontSize < 15 && fit.fontSize >= 9.5);
  });

  it('wraps a long exact product onto several lines in a big cell', () => {
    const fit = fitCellText(22_801_763_489, 22_801_763_489, 104, 15);
    assert.deepEqual(fit.lines, ['519,920,418,208,', '293,453,121']);
  });

  it('falls back to compact text, then to nothing', () => {
    assert.deepEqual(fitCellText(104_723, 104_729, 30, 15).lines, ['11B']);
    assert.deepEqual(fitCellText(22_801_763_489, 22_801_763_489, 56, 15).lines, ['5.2e20']);
    assert.equal(fitCellText(104_723, 104_729, 5, 15), null);
  });
});

describe('formatCell', () => {
  it('shows the full product when it fits', () => {
    assert.equal(formatCell(5, 5, 4), '25');
    assert.equal(formatCell(11, 997, 6), '10,967');
  });

  it('falls back to a compact form, then to nothing', () => {
    assert.equal(formatCell(104_723, 104_729, 6), '11B');
    assert.equal(formatCell(29_996_224_275_833, 29_996_224_275_833, 6), '9.0e26');
    assert.equal(formatCell(29_996_224_275_833, 29_996_224_275_833, 5), '9e26');
    assert.equal(formatCell(11, 997, 2), '');
  });
});
