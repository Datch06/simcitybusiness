// "Your company", in the settings: where it is kept, a file to take it away, a button to erase it.
import { h } from '../web/hud/dom.js';
import { t } from '../web/hud/i18n.js';
import { forgetTour } from '../web/hud/tour.js';
import { packSave } from '../src/save-file.js';

const plain = (value) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = h('a', { href: url, download: name, hidden: true });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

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
      download(`${plain(game.company.state.company.name) || 'company'}-${now.toISOString().slice(0, 10)}.json`, packSave(dir, now));
      actions.toast(t('keep.saved'), 'good');
    };
    const ask = (value) => { sure = value; redraw(); };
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
