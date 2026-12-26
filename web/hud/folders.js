// The folders of the computer the team may read: opened here, after being told what leaves, and closed here.
import { api } from './api.js';
import { h } from './dom.js';
import { field, refusal, warning } from './forms.js';
import { t } from './i18n.js';

export function createFolderBox(actions, redraw, options) {
  let error = null;
  let folder = null; // a folder chosen to be opened, and not confirmed yet
  let refused = null; // one the system would not let the game read: { path, code }
  let draft = '';

  const ask = (path) => {
    if (!path.trim()) return;
    error = null;
    refused = null;
    folder = path.trim();
    redraw();
    document.getElementById('open-folder')?.scrollIntoView({ block: 'nearest' });
    actions.say(t('folders.ask'));
  };

  async function share(method, route, body) {
    error = null;
    folder = null;
    refused = null;
    const result = await actions.save(method, route, body);
    if (result.ok) draft = '';
    else if (result.code.startsWith('folder_denied')) {
      refused = { path: body.path, code: result.code };
      actions.say(refusal(result.code));
    } else error = refusal(result.code);
    redraw();
  }

  // Only a Mac has a page of its settings for this: the game opens it, the player decides there.
  const allow = (code, again) => h('div', { class: 'denied' },
    warning(t(`error.${code}`)),
    h('div', { class: 'row' },
      code === 'folder_denied_mac' && h('button', {
        type: 'button', class: 'primary', 'data-f': 'openPrivacy',
        onclick: () => api('POST', '/api/privacy').catch(actions.fail), text: t('folders.openSettings'),
      }),
      h('button', { type: 'button', class: 'soft', 'data-f': 'folderAgain', onclick: again, text: t('key.check') })));

  const confirm = () => h('div', { class: 'box confirm', id: 'open-folder' },
    h('h3', { text: t('folders.ask') }),
    h('p', {}, h('b', { text: folder })),
    h('ul', {}, ['folders.sent', 'folders.readOnly', 'folders.perJob', 'folders.noWeb'].map((key) => h('li', { text: t(key) }))),
    h('div', { class: 'row' },
      h('button', { type: 'button', class: 'primary', 'data-f': 'folderYes', onclick: () => share('POST', '/api/folders', { path: folder }), text: t('folders.yes') }),
      h('button', { type: 'button', class: 'soft', 'data-f': 'folderNo', onclick: () => { folder = null; redraw(); }, text: t('cancel') })));

  const add = (state) => {
    const input = h('input', {
      type: 'text', id: 'folder-path', 'data-f': 'folderPath', autocomplete: 'off', spellcheck: 'false',
      value: draft, oninput: (e) => { draft = e.target.value; },
    });
    const open = new Set(state.folders.map((f) => f.path));
    const usual = (options.get(state)?.folderSuggestions ?? []).filter((s) => !open.has(s.path));
    return h('div', { class: 'box' },
      h('form', { onsubmit: (e) => { e.preventDefault(); ask(input.value); } },
        field(t('folders.path'), input, { hint: t('folders.pathHint') }),
        h('button', { type: 'submit', class: 'soft', 'data-f': 'folderOpen', text: t('folders.open') })),
      usual.length > 0 && h('div', { class: 'row' }, usual.map((s) => h('button', {
        type: 'button', class: 'soft', 'data-f': `folder-${s.id}`, onclick: () => ask(s.path), text: t(`folders.${s.id}`),
      }))));
  };

  return {
    // Offered with real work only. A folder opened before can still be closed in the demonstration.
    draw(state, real) {
      return state.folders && (real || state.folders.length > 0) && [
        h('h3', { text: t('folders.title') }),
        h('p', { class: 'muted', text: t('folders.explain') }),
        state.folders.length > 0 && h('ul', { class: 'rules' }, state.folders.map((f, i) => h('li', {}, h('span', { text: f.path }),
          h('button', {
            type: 'button', class: 'link', 'data-f': `folderClose${i}`, onclick: () => share('DELETE', `/api/folders/${f.id}`),
            'aria-label': `${t('rules.remove')}: ${f.path}`, text: t('rules.remove'),
          }),
          f.denied && allow(f.denied, actions.sync)))),
        state.folders.length > 0 && h('p', { class: 'muted', text: t('folders.closing') }),
        real && (folder ? confirm() : state.folders.length < 3 ? add(state) : h('p', { class: 'muted', text: t('error.folder_count') })),
        refused && h('p', {}, h('b', { text: refused.path })),
        refused && allow(refused.code, () => share('POST', '/api/folders', { path: refused.path })),
        warning(error),
      ];
    },
    reset() {
      error = null;
      folder = null;
      refused = null;
      draft = '';
    },
    // Escape closes the question first. -> true when there was one
    escape() {
      if (!folder) return false;
      folder = null;
      redraw();
      return true;
    },
  };
}
