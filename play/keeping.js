// "Your company", in the settings: where it is kept, a file to take it away, a button to erase it.
import { h } from '../web/hud/dom.js';
import { download } from '../web/hud/download.js';
import { toControl } from '../web/hud/focus.js';
import { t } from '../web/hud/i18n.js';
import { forgetTour } from '../web/hud/tour.js';
import { packSave } from '../src/save-file.js';

export function createKeeping({ game, keep, dir }) {
  let sure = false;

  async function erase() {
    game.letGo();
    await keep?.erase().catch(() => {});
    forgetTour();
    location.reload();
  }

  return (actions, redraw) => {
    const save = () => {
      const now = new Date();
      download(game.company.state.company.name, packSave(dir, now), now);
      actions.toast(t('keep.saved'), 'good');
    };
    // The keyboard follows the question, on the safe button.
    const ask = (value) => { sure = value; redraw(); toControl(value ? 'keepNo' : 'keepErase'); };
    const kept = keep && document.documentElement.dataset.unsaved === undefined;
    return h('div', { class: 'box', id: 'keeping' },
      h('h3', { text: t('keep.title') }),
      h('p', { text: t(kept ? 'keep.here' : 'keep.nowhere') }),
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'primary', 'data-f': 'keepSave', onclick: save, text: t('keep.save') }),
        !sure && h('button', { type: 'button', class: 'link', 'data-f': 'keepErase', onclick: () => ask(true), text: t('keep.erase') })),
      sure && h('p', { class: 'warning', role: 'alert', text: t('keep.eraseWhy') }),
      sure && h('div', { class: 'row' },
        h('button', { type: 'button', class: 'drop', 'data-f': 'keepSure', onclick: erase, text: t('keep.sure') }),
        h('button', { type: 'button', class: 'link', 'data-f': 'keepNo', onclick: () => ask(false), text: t('cancel') })),
      h('p', { class: 'muted', text: t('keep.use') }));
  };
}
