import { readN } from './readN.js';
import { MAX_N } from './page.js';

/** What the button says, a new line with every hop. */
export const CALLS = ['Press me!', 'Too easy for you?', 'I can count to a trillion', 'Come on, just one click', 'Please?'];

const DEEP_MAX_N = 1_000_000_000_000;

/**
 * The button that asks to be pressed. It hops a few times (simple.css) and says
 * something new each time, then rests. When N is too big for the simple table
 * it wakes up again and offers to take over.
 */
export function startDeepButton({ link, call }) {
  let next = 1;
  link.addEventListener('animationiteration', (event) => {
    if (event.animationName !== 'hop' || link.classList.contains('eager')) return;
    call.textContent = CALLS[next++ % CALLS.length];
  });

  return {
    /** Keeps the link on the same N as the table. */
    update(text) {
      const { n } = readN(text, DEEP_MAX_N);
      link.href = n ? `deep.html?n=${n}` : 'deep.html';
      const eager = n > MAX_N;
      if (eager) call.textContent = `${n.toLocaleString('en-US')}? Let me do it!`;
      else if (link.classList.contains('eager')) call.textContent = CALLS[0];
      link.classList.toggle('eager', eager);
    },
  };
}
