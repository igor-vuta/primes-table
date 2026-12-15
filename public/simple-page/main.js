import { startPage } from '../simple/page.js';
import { startDeepButton } from '../simple/deepButton.js';

const $ = (selector) => document.querySelector(selector);

const deepButton = startDeepButton({ link: $('#deep'), call: $('#deep-call') });

startPage({
  form: $('#controls'),
  input: $('#n'),
  slider: $('#slider'),
  status: $('#status'),
  table: $('#table'),
  startText: new URLSearchParams(location.search).get('n') ?? '10',
  onChange: deepButton.update,
});
