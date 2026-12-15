/**
 * Builds the static site for GitHub Pages into _site/:
 *   public/*      -> _site/
 *   src/primes/*  -> _site/primes/   (the page's Web Worker imports these)
 *   src/table/*   -> _site/table/    (shown in the page's code section)
 *
 * There is no server on GitHub Pages, so the page notices that /api is
 * missing and runs the same prime code in the browser instead.
 */
import { cp, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));

await rm(root('_site'), { recursive: true, force: true });
await cp(root('public'), root('_site'), { recursive: true });
await cp(root('src/primes'), root('_site/primes'), { recursive: true });
await cp(root('src/table'), root('_site/table'), { recursive: true });
console.log('Built _site/ for GitHub Pages');
