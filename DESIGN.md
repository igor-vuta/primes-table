# Design

Plain and quiet: the table is the only colourful thing on the page.

- **Themes:** light and dark, following the system setting (`prefers-color-scheme`).
  The HTML colours live in `public/styles.css`; the canvas colours in `public/js/theme.js`. Keep them in step.
- **Cells:** a soft scale from the smallest product to the largest (pale to blue in light, grey to teal in dark).
- **Diagonal** (the squares p², where the table mirrors itself): outlined in the accent colour.
  The accent is blue in light and white in dark. It also marks the hovered prime and the main button.
- **Type:** the system font, and the system monospace for numbers.
- **No icons and no libraries.** Text buttons; one line of hints under the table.
