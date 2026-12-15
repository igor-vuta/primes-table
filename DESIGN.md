# Design

Plain and quiet: the table is the only colourful thing on the page.

- **Themes:** light and dark, following the system setting (`prefers-color-scheme`).
  The HTML colours live in `public/theme.css`, shared by both pages; the canvas colours in `public/deep-page/theme.js`. Keep them in step.
- **Cells:** a soft scale from the smallest product to the largest (pale to blue in light, grey to teal in dark).
- **Layout:** title, then settings on the left and the table on the right, all on one screen. One column on a phone.
  A table that can be read whole opens whole, with cells stretched to fill the width.
- **Clicks:** targets are 40 px high, 44 px on a phone. Options apply at once; only a typed N waits for Show.
  Clicking a cell keeps its product in the bar above the table.
- **Full screen:** the same table card over the whole window, with search. "Back", Close or Escape leaves it.
- **Search:** by index (5, or row and column 5 x 8) or by prime (11, or 11 x 19). Headers show both.
- **Scrolling:** the table only takes a swipe it can use. At its edge, or when all of it is visible, the page scrolls.
- **Diagonal** (the squares p², where the table mirrors itself): a thin outline, quieter than the selected cell's ring.
- **Accent:** blue in light, mint in dark. It marks whatever is chosen and the main button.
- **Type:** the system font, and the system monospace for numbers.
- **No icons and no libraries.**
