// "Your company", in the settings: where it is kept, a file to take it away or to bring one, a button to erase it.
import { h } from '../web/hud/dom.js';
import { download } from '../web/hud/download.js';
import { toControl } from '../web/hud/focus.js';
import { t } from '../web/hud/i18n.js';
import { warning } from '../web/hud/forms.js';
import { whyNot } from '../web/hud/saving.js';
import { forgetTour } from '../web/hud/tour.js';
import { packSave, SAVE_BYTES, stageSave } from '../src/save-file.js';
import { discard } from '../src/core/held.js';

// Puts the company of a file in the place of the one kept here, all at once. Refused: nothing has changed.
export async function takeSave({ game, keep, text }) {
  stageSave(text, '/aside');
  discard('/aside');
  game.letGo();
  try {
    await game.settled();
    const before = await keep.take();
    const bytes = new TextEncoder();
    const written = await keep.write([
      ...before.map(([name]) => ['delete', name]),
      ...Object.entries(JSON.parse(text).files).map(([name, body]) => ['write', name, bytes.encode(body)]),
    ]);
    if (!written) throw new Error('another tab has the company');
  } catch (error) {
    // Nothing was written, and the game of this page was let go already: `gone` says it must start again.
    const code = error.name === 'QuotaExceededError' ? 'disk_full' : 'disk_error';
    throw Object.assign(new Error(code, { cause: error }), { code, gone: true });
  }
}

export function createKeeping({ game, keep, dir, speakAll }) {
  let sure = false;
  let chosen = null; // the file picked, and not confirmed yet
  let problem = '';

  async function open(redraw) {
    const file = chosen;
    chosen = null;
    try {
      if (file.size > SAVE_BYTES) throw Object.assign(new Error('too_large'), { code: 'too_large' });
      const text = await file.text();
      // The journal of the file may speak any language of the game.
      await speakAll();
      await takeSave({ game, keep, text });
      location.reload();
    } catch (error) {
      console.error(error);
      problem = t('keep.notOpened', { why: whyNot({ ...error, code: error.code, ...error.details }) });
      if (error.gone) {
        // A box that waits to be read, then the page starts over on the company that is still kept.
        alert(problem);
        location.reload();
      }
      redraw();
    }
  }

  async function erase() {
    game.letGo();
    await keep?.erase().catch(() => {});
    forgetTour();
    location.reload();
  }

  return (actions, redraw, state = game.company.state) => {
    const picker = h('input', {
      type: 'file', accept: '.json,application/json', hidden: true, 'data-f': 'keepFile',
      onchange: (e) => { [chosen = null] = e.target.files; problem = ''; redraw(); },
    });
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
        kept && h('button', { type: 'button', class: 'soft', 'data-f': 'keepOpen', onclick: () => picker.click(), text: t('keep.openFile') }),
        !sure && h('button', { type: 'button', class: 'link', 'data-f': 'keepErase', onclick: () => ask(true), text: t('keep.erase') })),
      picker,
      chosen && h('p', { class: 'warning', role: 'alert', text: t('keep.openHere', { file: chosen.name, name: state.company.name }) }),
      chosen && h('div', { class: 'row' },
        h('button', { type: 'button', class: 'primary', 'data-f': 'keepReplace', onclick: () => open(redraw), text: t('keep.replace') }),
        h('button', { type: 'button', class: 'link', 'data-f': 'keepNo', onclick: () => { chosen = null; redraw(); }, text: t('cancel') })),
      warning(problem),
      sure && h('p', { class: 'warning', role: 'alert', text: t('keep.eraseWhy') }),
      sure && h('div', { class: 'row' },
        h('button', { type: 'button', class: 'drop', 'data-f': 'keepSure', onclick: erase, text: t('keep.sure') }),
        h('button', { type: 'button', class: 'link', 'data-f': 'keepNo', onclick: () => ask(false), text: t('cancel') })),
      h('p', { class: 'muted', text: t('keep.use') }));
  };
}
