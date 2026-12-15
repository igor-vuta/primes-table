# Design

Rules for the web page in `public/`. Read before changing the UI.

## Character

A calm, precise instrument for exploring numbers. It should feel like a well-made map
viewer: dark, quiet chrome, so the table itself is the only colourful thing on screen.

## Hard limits

- No UI, icon or animation libraries. Plain HTML, CSS and ES modules.
- The table is drawn on `<canvas>`; only visible cells are drawn (see README).
- Icons are inline SVG in one consistent style: 24×24 grid, 1.75px stroke, round caps and joins,
  `currentColor`.
- Must stay usable by keyboard: every control is focusable with a visible focus ring;
  the canvas takes arrow keys and +/−.
- Respect `prefers-reduced-motion`: no transitions or shimmer when it is set.

## Tokens

| Token | Value | Use |
| --- | --- | --- |
| `--bg` | `#0f1115` | page background (neutral charcoal, faint blue tint) |
| `--panel` | `#161920` | header, toolbar, table frame, sticky table headers |
| `--raised` | `#1d212b` | inputs, chips, buttons |
| `--line` | `#272c38` | 1px borders |
| `--text` | `#e8eaf0` | primary text |
| `--muted` | `#8b93a7` | labels, secondary text |
| `--accent` | `#e8b04b` | the single accent: diagonal, active labels, primary button |
| `--danger` | `#f07171` | errors only |

Heat-map gradient for cell values (square-root scale): `#202634` → `#2e5d68` → `#5c8f7a` → `#e8b04b`.
Cell text switches to dark (`#16130c`) on the bright end of the scale to keep contrast above 4.5:1.

## Type

- UI: `Geist`, falling back to `system-ui`. Weights 400/500/600.
- Numbers (cells, headers, readouts): `Geist Mono`, falling back to `ui-monospace`, tabular figures.
- Sentence case everywhere. Title 18px/600 with −0.01em tracking; labels 12px/500.

## Shape and motion

- Radii: 12px for the table frame, 8px for controls, 6px for chips, tiles scale with zoom (max 6px).
- Cells are tiles with a small gap when zoomed in, a flat heat map when zoomed out.
- Transitions 160ms ease-out on colour, background and transform; buttons press to `scale(0.97)`.
