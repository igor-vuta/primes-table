/**
 * The multiplication table of `primes` as HTML: the same grid as formatTable.js,
 * for the web page. The squares p x p get a class, to mark the diagonal.
 *
 * @param {number[]} primes
 * @returns {string} the rows of a <table>
 */
export function htmlTable(primes) {
  const heading = primes.map((p) => `<th scope="col">${p}</th>`).join('');
  const rows = primes.map((a) => {
    const cells = primes.map((b) => (a === b ? `<td class="square">${a * b}</td>` : `<td>${a * b}</td>`));
    return `<tr><th scope="row">${a}</th>${cells.join('')}</tr>`;
  });
  return `<thead><tr><td></td>${heading}</tr></thead><tbody>${rows.join('')}</tbody>`;
}
