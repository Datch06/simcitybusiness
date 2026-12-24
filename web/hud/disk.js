// What the player must know about the disk: it refuses to write, or the journal was found damaged and put right.
import { h, swap } from './dom.js';
import { toDesk } from './focus.js';
import { locale, t, tn } from './i18n.js';

let read = null; // the notice of a repair, closed by the player

export function createDiskNotice() {
  const el = h('section', { class: 'pause', role: 'alert', hidden: true });
  let shown = '';
  return {
    el,
    update({ state: { disk, repaired } }) {
      const told = !disk && repaired && repaired.copy !== read ? repaired : null;
      const key = disk || told ? JSON.stringify([locale(), disk, told]) : '';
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
      }
    },
  };
}
