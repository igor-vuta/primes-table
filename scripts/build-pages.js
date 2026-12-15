/**
 * Builds the static site for GitHub Pages into _site/:
 *   public/*      -> _site/
 *   src/simple/*  -> _site/simple/   (both pages import these)
 *   src/deep/*    -> _site/deep/     (the deep page's Web Worker imports these)
 *
 * There is no server on GitHub Pages, so the deep page notices that /api is
 * missing and runs the same prime code in the browser instead.
 */
import { cp, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));

await rm(root('_site'), { recursive: true, force: true });
await cp(root('public'), root('_site'), { recursive: true });
await cp(root('src/simple'), root('_site/simple'), { recursive: true });
await cp(root('src/deep'), root('_site/deep'), { recursive: true });
console.log('Built _site/ for GitHub Pages');
