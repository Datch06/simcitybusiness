// "Your company", in the settings of the installed game: save it to a file, open one in its place.
import { download } from './download.js';
import { h } from './dom.js';
import { toControl } from './focus.js';
import { has, t } from './i18n.js';
import { refusal, warning } from './forms.js';

// The server refuses more: said here, before the file is sent for nothing.
const MOST_BYTES = 100 * 1024 * 1024;
const OPENED = 'company-opened';

// The page starts over on the company just opened, and says where the one before went.
export function reopened(opened) {
  try {
    sessionStorage.setItem(OPENED, JSON.stringify(opened));
  } catch { /* the page then starts over without a word */ }
  location.reload();
}

// -> { name, copy } once, after such a start, else null
export function justOpened() {
  try {
    const opened = JSON.parse(sessionStorage.getItem(OPENED));
    sessionStorage.removeItem(OPENED);
    return opened;
  } catch {
    return null;
  }
}

// What the player reads when the game says no. `error`: { code, reason, file, folder }
export function whyNot(error) {
  if (error.code === 'too_large') return t('keep.bad.too_big');
  if (error.code !== 'bad_save') return refusal(error.code);
  return has(`keep.bad.${error.reason}`) ? t(`keep.bad.${error.reason}`, { file: error.file }) : t('error.other');
}

// saves: edition.saves, the two doors to the game.
export function createSaving(saves, redraw) {
  let chosen = null; // the file picked, and not confirmed yet
  let working = false;
  let problem = '';

  async function run(work) {
    working = true;
    problem = '';
    redraw();
    try {
      await work();
    } catch (error) {
      problem = error.message;
    }
    working = false;
    redraw();
  }

  const giveUp = () => {
    chosen = null;
    redraw();
    toControl('keepOpen');
  };

  const save = async (actions) => {
    await run(async () => {
      try {
        const { name, text } = await saves.write();
        download(name, text);
        actions.toast(t('keep.saved'), 'good');
      } catch (error) {
        // Real work never travels in a file: the folder is then the way to keep a copy.
        throw new Error(error.reason === 'real_work' ? t('keep.noFile', { folder: error.folder }) : t('keep.notSaved', { why: whyNot(error) }));
      }
    });
    // The buttons were switched off meanwhile, and let the keyboard go.
    toControl('keepSave');
  };

  const open = () => run(async () => {
    const file = chosen;
    chosen = null;
    try {
      if (file.size > MOST_BYTES) throw Object.assign(new Error('too_large'), { code: 'too_large' });
      reopened(await saves.open(await file.text()));
    } catch (error) {
      throw new Error(t('keep.notOpened', { why: whyNot(error) }));
    }
  });

  return {
    reset() { chosen = null; problem = ''; },
    draw(actions, state) {
      const picker = h('input', {
        type: 'file', accept: '.json,application/json', hidden: true, 'data-f': 'keepFile',
        onchange: (e) => { [chosen = null] = e.target.files; problem = ''; redraw(); },
      });
      return h('div', { class: 'box', id: 'saving' },
        h('h3', { text: t('keep.title') }),
        h('p', { text: t('keep.onComputer') }),
        h('div', { class: 'row' },
          h('button', { type: 'button', class: 'soft', disabled: working, 'data-f': 'keepSave', onclick: () => save(actions), text: t('keep.save') }),
          h('button', { type: 'button', class: 'soft', disabled: working, 'data-f': 'keepOpen', onclick: () => picker.click(), text: t('keep.open') })),
        picker,
        chosen && h('p', { class: 'warning', role: 'alert', text: t('keep.openWhy', { file: chosen.name, name: state.company.name }) }),
        chosen && h('div', { class: 'row' },
          h('button', { type: 'button', class: 'primary', 'data-f': 'keepReplace', onclick: open, text: t('keep.replace') }),
          h('button', { type: 'button', class: 'link', 'data-f': 'keepNo', onclick: giveUp, text: t('cancel') })),
        warning(problem),
        h('p', { class: 'muted', text: t('keep.inside') }));
    },
  };
}
