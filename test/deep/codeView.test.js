import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { SNIPPETS, codeLines, extractDeclarations, highlight } from '../../public/deep-page/codeView.js';

const source = `import { x } from './x.js';

/**
 * Doubles a number.
 */
export function double(n) {
  return n * 2;
}

export const LIMIT = 10;

export const TABLE = Object.freeze({
  a: 1,
});

export function* count() {
  yield 1;
}
`;

describe('extractDeclarations', () => {
  it('cuts out a function with its doc comment', () => {
    assert.equal(
      extractDeclarations(source, ['double']),
      '/**\n * Doubles a number.\n */\nexport function double(n) {\n  return n * 2;\n}',
    );
  });

  it('handles one-line constants, multi-line constants and generators, in the order asked', () => {
    assert.equal(
      extractDeclarations(source, ['count', 'LIMIT', 'TABLE']),
      'export function* count() {\n  yield 1;\n}\n\nexport const LIMIT = 10;\n\nexport const TABLE = Object.freeze({\n  a: 1,\n});',
    );
  });

  it('throws for a name that is not there', () => {
    assert.throws(() => extractDeclarations(source, ['missing']), /"missing" not found/);
  });

  it('finds every snippet the page shows in the real source files', async () => {
    for (const { file, names } of SNIPPETS) {
      const code = extractDeclarations(await readFile(new URL(`../../src/${file}`, import.meta.url), 'utf8'), names);
      for (const name of names) assert.match(code, new RegExp(`export (function\\*? |const )${name}\\b`));
    }
  });
});

describe('highlight', () => {
  it('wraps comments, strings, keywords and numbers', () => {
    assert.equal(
      highlight("const a = 'x'; // hi"),
      '<span class="tok-keyword">const</span> a = <span class="tok-string">\'x\'</span>; <span class="tok-comment">// hi</span>',
    );
    assert.equal(highlight('n * 2'), 'n * <span class="tok-number">2</span>');
  });

  it('escapes HTML, inside and outside tokens', () => {
    assert.equal(highlight('a < b'), 'a &lt; b');
    assert.equal(highlight('"<b>"'), '<span class="tok-string">"&lt;b&gt;"</span>');
  });

  it('does not highlight keywords inside comments or strings', () => {
    assert.equal(highlight('// return'), '<span class="tok-comment">// return</span>');
  });
});

describe('codeLines', () => {
  it('makes one block per line, with its indentation', () => {
    assert.equal(
      codeLines('f(\n  a)'),
      '<span class="line" style="--indent: 0">f(</span><span class="line" style="--indent: 2">  a)</span>',
    );
  });

  it('marks doc comments and closes their highlighting on every line', () => {
    assert.equal(
      codeLines('/**\n * Hi\n */\nx'),
      '<span class="line doc" style="--indent: 0"><span class="tok-comment">/**</span></span>' +
        '<span class="line doc" style="--indent: 1"><span class="tok-comment"> * Hi</span></span>' +
        '<span class="line doc" style="--indent: 1"><span class="tok-comment"> */</span></span>' +
        '<span class="line" style="--indent: 0">x</span>',
    );
  });
});
