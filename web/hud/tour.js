// The first minute: three short bubbles, each next to what it talks about.
import { h } from './dom.js';
import { toDesk } from './focus.js';
import { t } from './i18n.js';

const STEPS = [['tour.office', '#stage', 'stage'], ['tour.desk', '#desk', 'desk'], ['tour.goal', '.goal', 'goal']];
const KEY = 'tour-done';

const remembered = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
const remember = () => { try { localStorage.setItem(KEY, '1'); } catch { /* private window */ } };

// A company erased leaves nothing behind, the visit included.
export const forgetTour = () => { try { localStorage.removeItem(KEY); } catch { /* private window */ } };

export function startTour(box, toOffice = () => {}) {
  if (remembered()) return () => false;
  let step = 0;
  let target = null;
  const close = () => {
    if (!box.firstChild) return false;
    remember();
    target?.classList.remove('spot');
    box.replaceChildren();
    // The keyboard lands on what to do now, not at the top of the page.
    toDesk();
    return true;
  };
  const onScreen = (selector) => {
    const node = document.querySelector(selector);
    return node && !node.closest('[hidden]') ? node : null;
  };
  const show = () => {
    target?.classList.remove('spot');
    // A bubble about something that is not there is passed over.
    while (step < STEPS.length && !(target = onScreen(STEPS[step][1]))) step += 1;
    if (step === STEPS.length) { close(); return; }
    const [key, , place] = STEPS[step];
    target.classList.add('spot');
    const next = h('button', {
      type: 'button', class: 'primary', // A sheet or the book opened meanwhile is left first: what comes next is at the office.
      onclick: () => { step += 1; if (step < STEPS.length) toOffice(); show(); },
      text: t(step === STEPS.length - 1 ? 'tour.done' : 'tour.next'),
    });
    box.replaceChildren(h('div', { class: `bubble at-${place}`, role: 'dialog', 'aria-label': t('tour.title'), 'aria-describedby': 'tour-words' },
      h('p', { id: 'tour-words', text: t(key) }),
      h('div', { class: 'row' }, h('span', { class: 'muted', text: `${step + 1} / ${STEPS.length}` }),
        h('button', { type: 'button', class: 'link', onclick: close, text: t('tour.skip') }), next)));
    next.focus({ preventScroll: true });
  };
  show();
  return close;
}
