import { generatePrimes } from './index.js';
import { htmlTable } from './htmlTable.js';
import { readN } from './readN.js';

/** 100 x 100 is the most a plain HTML table shows instantly. Deep mode goes further. */
export const MAX_N = 100;

/** "0.02 ms", or "under 0.1 ms" where the browser's clock is too coarse to tell. */
export function formatTime(ms) {
  return ms < 0.1 ? 'under 0.1 ms' : `${ms.toFixed(1)} ms`;
}

/**
 * Runs the page: the table follows N as it is typed or dragged.
 * The elements are passed in, so this is tested without a browser.
 */
export function startPage({ form, input, slider, status, table, startText, onChange }) {
  function show() {
    const { n, error } = readN(input.value, MAX_N);
    input.setAttribute('aria-invalid', String(Boolean(error)));
    onChange(input.value);
    if (error) {
      status.textContent = error;
      return;
    }
    slider.value = n;
    const start = performance.now();
    const primes = generatePrimes(n, form.elements.algorithm.value);
    const elapsed = performance.now() - start;
    table.innerHTML = htmlTable(primes);
    status.textContent = `${n} ${n === 1 ? 'prime' : 'primes'} found in ${formatTime(elapsed)}`;
  }

  input.addEventListener('input', show);
  slider.addEventListener('input', () => {
    input.value = slider.value;
    show();
  });
  form.addEventListener('change', show); // another algorithm
  form.addEventListener('submit', (event) => event.preventDefault()); // Enter: already up to date

  generatePrimes(1); // the first call also loads and compiles the code: keep that out of the time shown
  input.value = startText;
  show();
}
