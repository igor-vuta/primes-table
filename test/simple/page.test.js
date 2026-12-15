import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatTime, startPage } from '../../src/simple/page.js';
import { CALLS, startDeepButton } from '../../src/simple/deepButton.js';

/** Just enough of an HTML element: events, attributes and a class list. */
function fakeElement(properties = {}) {
  const classes = new Set();
  return Object.assign(new EventTarget(), {
    attributes: {},
    setAttribute(name, value) {
      this.attributes[name] = value;
    },
    classList: {
      contains: (name) => classes.has(name),
      toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)),
    },
    ...properties,
  });
}

function openPage(startText = '3') {
  const page = {
    form: fakeElement({ elements: { algorithm: { value: 'sieve' } } }),
    input: fakeElement(),
    slider: fakeElement(),
    status: fakeElement(),
    table: fakeElement({ innerHTML: '' }),
    startText,
    changes: [],
    onChange: (text) => page.changes.push(text),
  };
  startPage(page);
  const type = (text) => {
    page.input.value = text;
    page.input.dispatchEvent(new Event('input'));
  };
  const rows = () => page.table.innerHTML.split('<tr>').length - 1;
  return { ...page, type, rows };
}

describe('simple page', () => {
  it('shows a table straight away', () => {
    const { rows, status, slider } = openPage('3');
    assert.equal(rows(), 4);
    assert.equal(slider.value, 3);
    assert.match(status.textContent, /^3 primes found in .*ms$/);
  });

  it('follows N as it is typed', () => {
    const { type, rows, status, changes } = openPage();
    type('1');
    assert.equal(rows(), 2);
    assert.match(status.textContent, /^1 prime found/);
    type('100');
    assert.equal(rows(), 101);
    assert.deepEqual(changes, ['3', '1', '100']);
  });

  it('follows the slider', () => {
    const { slider, input, rows } = openPage();
    slider.value = '25';
    slider.dispatchEvent(new Event('input'));
    assert.equal(input.value, '25');
    assert.equal(rows(), 26);
  });

  it('keeps the last table and explains a bad N', () => {
    const { type, rows, status, input } = openPage();
    type('101');
    assert.match(status.textContent, /at most 100/);
    assert.equal(input.attributes['aria-invalid'], 'true');
    assert.equal(rows(), 4);
    type('5');
    assert.equal(input.attributes['aria-invalid'], 'false');
  });

  it('switches the algorithm, and does not reload on Enter', () => {
    const { form, rows } = openPage();
    form.elements.algorithm.value = 'trialDivision';
    form.dispatchEvent(new Event('change'));
    assert.equal(rows(), 4);
    assert.equal(form.dispatchEvent(new Event('submit', { cancelable: true })), false);
  });

  it('does not claim a time the clock cannot measure', () => {
    assert.equal(formatTime(0), 'under 0.1 ms');
    assert.equal(formatTime(1.234), '1.2 ms');
  });
});

describe('deep mode button', () => {
  const hop = (link, animationName) => link.dispatchEvent(Object.assign(new Event('animationiteration'), { animationName }));

  it('says something new with every hop, and starts over at the end', () => {
    const link = fakeElement();
    const call = { textContent: CALLS[0] };
    startDeepButton({ link, call });
    hop(link, 'other');
    assert.equal(call.textContent, CALLS[0]);
    for (const expected of [...CALLS.slice(1), CALLS[0]]) {
      hop(link, 'hop');
      assert.equal(call.textContent, expected);
    }
  });

  it('takes N along, and offers to help when N is too big', () => {
    const link = fakeElement();
    const call = { textContent: CALLS[0] };
    const button = startDeepButton({ link, call });
    button.update('10');
    assert.equal(link.href, 'deep.html?n=10');
    assert.equal(call.textContent, CALLS[0]);

    button.update('5000');
    assert.equal(link.href, 'deep.html?n=5000');
    assert.equal(call.textContent, '5,000? Let me do it!');
    hop(link, 'hop');
    assert.equal(call.textContent, '5,000? Let me do it!');

    button.update('');
    assert.equal(link.href, 'deep.html');
    assert.equal(call.textContent, CALLS[0]);
  });
});
