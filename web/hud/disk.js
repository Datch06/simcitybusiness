// What the player must know about the disk: it refuses to write, the journal was found damaged and put right, or a
// company was brought back after an opening that was cut short.
import { h, swap } from './dom.js';
import { toDesk } from './focus.js';
import { locale, t, tn } from './i18n.js';

let read = null; // the notice of a repair, closed by the player
let seen = false; // the notice of a company brought back, closed too

export function createDiskNotice() {
  const el = h('section', { class: 'pause', role: 'alert', hidden: true });
  let shown = '';
  return {
    el,
    update({ state: { disk, repaired, restored } }) {
      const told = !disk && repaired && repaired.copy !== read ? repaired : null;
      const back = !disk && !told && restored && !seen;
      const key = disk || told || back ? JSON.stringify([locale(), disk, told, back]) : '';
      if (key === shown) return;
      shown = key;
      el.hidden = !key;
      if (disk) swap(el, h('h2', { tabindex: -1, text: t(`${disk}.title`) }), h('p', { text: t(`${disk}.text`) }));
      else if (told) {
        swap(el, h('h2', { tabindex: -1, text: t('repaired.title') }),
          h('p', {}, h('span', { text: tn('repaired.text', told.lost) }), ' ', h('span', { text: t('repaired.copy', { file: told.copy }) })),
          h('div', { class: 'row' }, h('button', {
            type: 'button', class: 'primary', 'data-f': 'repaired', text: t('repaired.ok'),
            onclick: () => { read = told.copy; el.hidden = true; shown = ''; toDesk(); },
          })));
      } else if (back) {
        swap(el, h('h2', { tabindex: -1, text: t('restored.title') }), h('p', { text: t('restored.text') }),
          h('div', { class: 'row' }, h('button', {
            type: 'button', class: 'primary', 'data-f': 'restored', text: t('repaired.ok'),
            onclick: () => { seen = true; el.hidden = true; shown = ''; toDesk(); },
          })));
      }
    },
  };
}
