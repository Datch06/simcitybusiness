// Finished work: all that was approved stays within reach, to be read again and saved, even once whoever did it has left.
import { toControl } from './focus.js';
import { h } from './dom.js';
import { t } from './i18n.js';
import { approvedWork, previousVersion } from './model.js';
import { createPiece, earlierFiles } from './piece.js';
import { reportLine } from './report.js';

const titleOf = (state, delivery) => state.missions.find((m) => m.id === delivery.missionId)?.title ?? delivery.title;

export function createWork(actions, redraw) {
  let opened = null;
  let piece = null;

  const show = (id) => {
    piece?.dispose();
    piece = null;
    opened = id;
  };
  const open = (id) => {
    show(id);
    redraw();
    toControl('workTitle');
  };
  // Back on the line it was opened from.
  const shut = () => {
    const from = opened;
    show(null);
    redraw();
    toControl(`work${from}`);
  };

  // Who did it, if they are still here, and the day it was approved.
  const byline = (state, delivery) => [state.employees.find((e) => e.id === delivery.employeeId)?.name,
    new Date(delivery.decidedAt).toLocaleDateString(document.documentElement.lang, { dateStyle: 'medium' })].filter(Boolean).join(' · ');

  function reading(state, delivery) {
    piece ??= createPiece(delivery, { approved: true });
    return [
      h('button', { type: 'button', class: 'link', 'data-f': 'workBack', onclick: shut, text: t('work.back') }),
      h('h3', { tabindex: -1, 'data-f': 'workTitle', text: titleOf(state, delivery) }),
      h('p', { class: 'muted', text: byline(state, delivery) }),
      delivery.summary && h('p', { class: 'muted', text: delivery.summary }),
      state.missions.find((m) => m.id === delivery.missionId)?.engine !== 'api' && h('p', { class: 'advice', text: t('delivery.simulated') }),
      piece.el,
      earlierFiles(previousVersion(state, delivery)),
      state.missions.find((m) => m.id === delivery.missionId)?.engine === 'api' && reportLine(),
    ];
  }

  return {
    key: (state) => JSON.stringify([opened, opened ? null : approvedWork(state).map((d) => d.id), state.employees.map((e) => [e.id, e.name])]),
    preset: ({ id } = {}) => show(id ?? null),
    reset: () => show(null),
    // Escape goes back to the list before it closes the book.
    escape() {
      if (!opened) return false;
      shut();
      return true;
    },
    draw({ state }) {
      const work = approvedWork(state);
      const delivery = work.find((d) => d.id === opened);
      if (delivery) return reading(state, delivery);
      return [
        h('p', { class: 'muted', text: t(work.length ? 'work.explain' : 'work.empty') }),
        h('ul', { class: 'work' }, work.map((d) => h('li', {},
          h('span', {}, h('b', { text: titleOf(state, d) }), h('small', { class: 'muted', text: byline(state, d) })),
          h('button', {
            type: 'button', class: 'soft', 'data-f': `work${d.id}`, onclick: () => open(d.id),
            'aria-label': `${t('work.open')}: ${titleOf(state, d)}`, text: t('work.open'),
          })))),
      ];
    },
  };
}
