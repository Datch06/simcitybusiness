// Packs: what is installed, what ships with the game, and a look inside before installing.
import { api } from './api.js';
import { h } from './dom.js';
import { has, t } from './i18n.js';
import { field, refusal, warning } from './forms.js';
import { packContents } from './packview.js';

export function createPacks(actions, redraw) {
  let shipped = null;
  let loading = false;
  let preview = null; // { path, report }
  let path = '';
  let error = '';
  let doomed = null;
  let busy = false;

  const load = () => {
    if (loading) return;
    loading = true;
    api('GET', '/api/packs/shipped').then((r) => { shipped = r.packs; redraw(); }).catch(actions.fail);
  };

  const focus = (selector) => document.querySelector(selector)?.focus();

  async function send(method, route, body, done) {
    if (busy) return;
    busy = true;
    error = '';
    const result = await actions.save(method, route, body);
    busy = false;
    if (result.ok) done(result.data);
    else error = has(`error.${result.code}`) ? `${refusal(result.code)} ${result.message}` : refusal(result.code);
    redraw();
  }

  const look = (folder) => send('POST', '/api/packs/check', { path: folder }, (report) => {
    preview = { path: folder, report };
    queueMicrotask(() => { redraw(); focus('#pack-name'); });
  });

  const close = () => {
    preview = null;
    error = '';
    redraw();
    focus('#pack-path');
  };

  const install = () => send('POST', '/api/packs/install', { path: preview.path }, (pack) => {
    preview = null;
    path = '';
    actions.toast(t('packs.done', { name: pack.name }), 'good');
  });

  const installedRow = (pack) => {
    const button = (kind, id, text, onclick) => h('button', {
      type: 'button', class: kind, 'data-f': `${id}-${pack.id}`, 'aria-label': `${text}: ${pack.name}`, onclick, text,
    });
    return h('li', { class: 'box' },
      h('p', {}, h('b', { text: pack.name }), ' ', h('small', { class: 'muted', text: pack.version })),
      doomed === pack.id && h('p', { class: 'muted', text: t('packs.removeNote') }),
      h('div', { class: 'row' }, doomed === pack.id
        ? [button('drop', 'sure', t('packs.sure'), () => send('DELETE', `/api/packs/${pack.id}`, undefined, () => { doomed = null; })),
          button('link', 'keep', t('cancel'), () => { doomed = null; redraw(); })]
        : button('link', 'remove', t('packs.remove'), () => { doomed = pack.id; redraw(); })));
  };

  const shippedRow = (state, pack) => {
    const have = state.packs.some((p) => p.id === pack.id && p.version === pack.version);
    return h('li', { class: 'box' },
      h('p', {}, h('b', { text: pack.name }), ' ', h('small', { class: 'muted', text: pack.version }),
        have && h('small', { class: 'tag', text: t('packs.have') })),
      h('button', { type: 'button', class: 'soft', 'data-f': `look-${pack.id}`, 'aria-label': `${t('packs.look')}: ${pack.name}`, onclick: () => look(pack.path), text: t('packs.look') }));
  };

  return {
    key: (state) => [state.company.locale, state.packs],
    reset() { preview = null; error = ''; doomed = null; shipped = null; loading = false; },
    escape() {
      if (preview) close();
      else if (doomed) { doomed = null; redraw(); } else return false;
      return true;
    },
    draw({ state }) {
      if (preview) {
        return [
          h('button', { type: 'button', class: 'link', 'data-f': 'packBack', onclick: close, text: t('packs.back') }),
          packContents(preview.report),
          warning(error),
          h('div', { class: 'row' },
            h('button', { type: 'button', class: 'primary', 'data-f': 'install', disabled: !preview.report.ok, onclick: install, text: t('packs.install') }),
            h('button', { type: 'button', class: 'soft', 'data-f': 'cancel', onclick: close, text: t('cancel') })),
        ];
      }
      if (!shipped) load();
      return [
        h('p', { class: 'muted', text: t('packs.explain') }),
        warning(error),
        h('h3', { text: t('packs.installed') }),
        state.packs.length
          ? h('ul', { class: 'cards' }, state.packs.map(installedRow))
          : h('p', { class: 'muted', text: t('packs.none') }),
        h('h3', { text: t('packs.shipped') }),
        shipped ? h('ul', { class: 'cards' }, shipped.map((pack) => shippedRow(state, pack))) : h('p', { class: 'muted', text: t('piece.loading') }),
        h('form', { onsubmit: (e) => { e.preventDefault(); if (path.trim()) look(path.trim()); else { error = t('packs.needPath'); redraw(); } } },
          field(t('packs.folder'), h('input', { type: 'text', id: 'pack-path', 'data-f': 'pack-path', autocomplete: 'off', spellcheck: 'false', value: path, oninput: (e) => { path = e.target.value; } }),
            { hint: t('packs.folderHint') }),
          h('button', { type: 'submit', class: 'soft', 'data-f': 'lookPath', text: t('packs.look') })),
      ];
    },
  };
}
