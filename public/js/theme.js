/**
 * Canvas colours for the light and dark themes. The page follows the system
 * setting (prefers-color-scheme); styles.css holds the same colours for the HTML.
 *
 * gradient:     heat-map stops from the smallest product to the largest
 * darkTextFrom: from this point on the gradient, cell text switches to dark ink
 * lift:         how much the crosshair brightens (or darkens) heat-map pixels
 */
export const THEMES = {
  light: {
    frame: '#ffffff',
    panel: '#f6f7f9',
    divider: '#e3e6eb',
    headerText: '#5b6472',
    accent: '#1d4ed8',
    accentInk: '#ffffff',
    lightInk: '#ffffff',
    darkInk: '#111827',
    crosshair: 'rgba(29, 78, 216, 0.08)',
    hovered: '#111827',
    gradient: [
      [246, 248, 251],
      [222, 232, 246],
      [172, 201, 240],
      [112, 157, 226],
    ],
    darkTextFrom: 0,
    lift: -36,
  },
  dark: {
    frame: '#121417',
    panel: '#181b20',
    divider: '#272b33',
    headerText: '#8a919c',
    accent: '#f2f4f7',
    accentInk: '#121417',
    lightInk: 'rgba(255, 255, 255, 0.92)',
    darkInk: '#0e1513',
    crosshair: 'rgba(255, 255, 255, 0.08)',
    hovered: '#ffffff',
    gradient: [
      [34, 38, 46],
      [36, 60, 66],
      [44, 104, 98],
      [96, 182, 160],
    ],
    darkTextFrom: 0.8,
    lift: 60,
  },
};

const darkQuery = globalThis.matchMedia?.('(prefers-color-scheme: dark)');

/** The theme the system asks for right now. */
export function currentTheme() {
  return darkQuery?.matches ? THEMES.dark : THEMES.light;
}

/** Calls `listener` with the new theme whenever the system switches light/dark. */
export function onThemeChange(listener) {
  darkQuery?.addEventListener('change', () => listener(currentTheme()));
}
