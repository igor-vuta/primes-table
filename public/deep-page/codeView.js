/**
 * The "How it works" section: shows the key functions of the project, cut out
 * of the very source files the page runs, so the code shown can never go stale.
 *
 * extractDeclarations(), highlight() and codeLines() are pure and tested in Node;
 * showCode() wires them to the page.
 */

const REPO = 'https://github.com/igor-vuta/primes-table/blob/main/src/';

/** What to show, in reading order. `file` is relative to src/ (and to the page). */
export const SNIPPETS = [
  {
    title: 'Sieve of Eratosthenes',
    file: 'simple/sieveOfEratosthenes.js',
    names: ['upperBoundForNthPrime', 'primesUpTo', 'firstNPrimes'],
    note: 'Cross out the multiples of every prime; whatever is left is prime. Only odd numbers are stored, crossing out starts at p², and Rosser’s bound says how far to sieve, so it runs once.',
  },
  {
    title: 'Pluggable algorithms',
    file: 'simple/index.js',
    names: ['ALGORITHMS', 'generatePrimes'],
    note: 'Every algorithm is a function (n) => the first n primes. A new one is one file plus one line in this list; both pages, the API and the CLI all read it.',
  },
  {
    title: 'Trial division',
    file: 'simple/trialDivision.js',
    names: ['firstNPrimes'],
    note: 'The second algorithm: test each odd number against the primes up to its square root. Simpler and slower; the tests use it to check the sieve.',
  },
  {
    title: 'The table',
    file: 'simple/formatTable.js',
    names: ['formatTableLines'],
    note: 'The console version. Each column is as wide as its last row, because the primes are sorted. The table is never stored: here it is printed line by line, and the page multiplies p[row] × p[col] only for the cells on screen.',
  },
  {
    title: 'Huge N',
    file: 'deep/nthPrime.js',
    names: ['primesFromPosition'],
    note: 'Above a million primes, the page asks only for the primes at the positions on screen: estimate where the k-th prime is, count the primes below that point with π(x), then sieve a short window forward.',
  },
];

/**
 * Cuts the named top-level declarations, with their doc comments, out of a source file.
 * A declaration starts at `export function name`, `export function* name` or
 * `export const name` and ends at the first line that is just `}` or `});`.
 *
 * @param {string} source
 * @param {string[]} names
 * @returns {string}
 */
export function extractDeclarations(source, names) {
  const lines = source.split('\n');
  const pieces = names.map((name) => {
    const start = lines.findIndex((line) =>
      new RegExp(`^export (function\\*? |const )${name}\\b`).test(line),
    );
    if (start < 0) throw new Error(`"${name}" not found`);

    let first = start;
    if (lines[start - 1]?.trim() === '*/') {
      while (first > 0 && !lines[first - 1].trim().startsWith('/**')) first--;
      first--;
    }

    let last = start;
    if (!lines[start].trimEnd().endsWith(';')) {
      while (last < lines.length - 1 && !/^}\)?;?$/.test(lines[last])) last++;
    }
    return lines.slice(first, last + 1).join('\n');
  });
  return pieces.join('\n\n');
}

const KEYWORDS =
  'export|import|from|function|const|let|return|if|else|for|of|while|break|continue|throw|new|yield|true|false|null|undefined|Infinity';
const TOKENS = new RegExp(
  [
    String.raw`(\/\*[\s\S]*?\*\/|\/\/[^\n]*)`, // 1 comment
    String.raw`('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|\`(?:\\.|[^\`\\])*\`)`, // 2 string
    String.raw`\b(${KEYWORDS})\b`, // 3 keyword
    String.raw`\b(\d[\d_]*(?:\.\d+)?)\b`, // 4 number
  ].join('|'),
  'g',
);

const escapeHtml = (text) => text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

/**
 * Minimal JavaScript syntax highlighting: comments, strings, keywords, numbers.
 * Returns HTML with the source escaped and tokens wrapped in <span class="tok-…">.
 */
export function highlight(code) {
  let html = '';
  let last = 0;
  for (const match of code.matchAll(TOKENS)) {
    const kind = ['comment', 'string', 'keyword', 'number'][match.slice(1).findIndex(Boolean)];
    html += escapeHtml(code.slice(last, match.index));
    html += `<span class="tok-${kind}">${escapeHtml(match[0])}</span>`;
    last = match.index + match[0].length;
  }
  return html + escapeHtml(code.slice(last));
}

/**
 * The highlighted code as one HTML block per line, so that long lines can wrap
 * neatly on a phone: `--indent` holds the line's leading spaces, and lines of a
 * doc comment have the class "doc", so they can be hidden.
 */
export function codeLines(code) {
  const plain = code.split('\n');
  let open = ''; // the <span …> a multi-line token (a doc comment) is inside of
  let inDoc = false;
  return highlight(code)
    .split('\n')
    .map((html, i) => {
      const before = open;
      for (const [tag] of html.matchAll(/<span[^>]*>|<\/span>/g)) open = tag === '</span>' ? '' : tag;
      if (plain[i].trimStart().startsWith('/**')) inDoc = true;
      const isDoc = inDoc;
      if (plain[i].includes('*/')) inDoc = false;
      const indent = plain[i].length - plain[i].trimStart().length;
      return `<span class="line${isDoc ? ' doc' : ''}" style="--indent: ${indent}">${before}${html}${open && '</span>'}</span>`;
    })
    .join('');
}

/* c8 ignore start -- DOM wiring, checked in the browser */

/** Fills the code section: one tab per snippet. */
export function showCode(section) {
  const tabs = section.querySelector('.tabs');
  const note = section.querySelector('.code-note');
  const code = section.querySelector('code');
  const link = section.querySelector('.code-file');
  const sources = new Map();

  // Doc comments take a whole screen on a phone, and the note above already says the main thing.
  const pane = section.querySelector('.code-pane');
  const docsButton = section.querySelector('.code-docs');
  const showDocs = (shown) => {
    pane.classList.toggle('hide-docs', !shown);
    docsButton.setAttribute('aria-pressed', String(shown));
  };
  showDocs(!matchMedia('(max-width: 860px)').matches);
  docsButton.addEventListener('click', () => showDocs(pane.classList.contains('hide-docs')));

  let current = 0;

  const select = async (index) => {
    current = index;
    const snippet = SNIPPETS[index];
    [...tabs.children].forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index));
      tab.tabIndex = i === index ? 0 : -1; // Tab enters the list once; arrow keys move inside it
    });
    note.textContent = snippet.note;
    link.textContent = `src/${snippet.file}`;
    link.href = REPO + snippet.file;
    try {
      if (!sources.has(snippet.file)) sources.set(snippet.file, fetch(snippet.file).then((r) => r.text()));
      const html = codeLines(extractDeclarations(await sources.get(snippet.file), snippet.names));
      // A slow download must not overwrite a tab chosen after it.
      if (index === current) code.innerHTML = html;
    } catch {
      if (index === current) code.textContent = `Couldn’t load src/${snippet.file}; see it on GitHub above.`;
    }
  };

  SNIPPETS.forEach((snippet, i) => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.role = 'tab';
    tab.textContent = snippet.title;
    tab.addEventListener('click', () => select(i));
    tabs.append(tab);
  });
  tabs.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (current + step + SNIPPETS.length) % SNIPPETS.length;
    select(next);
    tabs.children[next].focus();
  });
  select(0);
}

/* c8 ignore stop */
