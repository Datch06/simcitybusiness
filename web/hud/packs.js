// Packs: what is installed, what ships with the game, and a look inside before installing.
import { api } from './api.js';
import { h } from './dom.js';
import { has, packName, t } from './i18n.js';
import { check, field, refusal, warning } from './forms.js';
import { packContents } from './packview.js';

export function createPacks(actions, redraw) {
  let shipped = null;
  let loading = false;
  let preview = null; // { path, report }
  let path = '';
  let wanted = { openRooms: false, addRounds: false };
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
    wanted = { openRooms: false, addRounds: false };
    queueMicrotask(() => { redraw(); focus('#pack-name'); });
  });

  const close = () => {
    preview = null;
    error = '';
    redraw();
    focus('#pack-path');
  };

  const install = () => send('POST', '/api/packs/install', { path: preview.path, ...wanted }, (pack) => {
    preview = null;
    path = '';
    actions.toast(t('packs.done', { name: packName(pack) }), 'good');
  });

  const tick = (key, label, hint, disabled = false) => check({
    checked: wanted[key], disabled, 'data-f': key, onchange: (e) => { wanted[key] = e.target.checked; },
  }, label, hint);

  // What else the pack can bring in, ticked by the player and by nobody else.
  const extras = ({ report }) => {
    const { office, newRounds, manifest } = report;
    if (!report.ok || !manifest) return null;
    const locked = office?.needed > office?.free;
    return [
      office?.needed > 0 && tick('openRooms', t(office.needed > 1 ? 'packs.openMany' : 'packs.openOne'),
        locked ? (office.nextLevel ? t('packs.openLater', { n: office.nextLevel }) : t('packs.openFull')) : t('packs.roomsNote'), locked),
      newRounds > 0 && tick('addRounds', t('packs.addRounds'), t('packs.roundsNote')),
    ];
  };

  const installedRow = (pack) => {
    const button = (kind, id, text, onclick) => h('button', {
      type: 'button', class: kind, 'data-f': `${id}-${pack.id}`, 'aria-label': `${text}: ${packName(pack)}`, onclick, text,
    });
    return h('li', { class: 'box' },
      h('p', {}, h('b', { text: packName(pack) }), ' ', h('small', { class: 'muted', text: pack.version })),
      doomed === pack.id && h('p', { class: 'muted', text: t('packs.removeNote') }),
      h('div', { class: 'row' }, doomed === pack.id
        ? [button('drop', 'sure', t('packs.sure'), () => send('DELETE', `/api/packs/${pack.id}`, undefined, () => { doomed = null; })),
          button('link', 'keep', t('cancel'), () => { doomed = null; redraw(); })]
        : button('link', 'remove', t('packs.remove'), () => { doomed = pack.id; redraw(); })));
  };

  const shippedRow = (state, pack) => {
    const have = state.packs.some((p) => p.id === pack.id && p.version === pack.version);
    return h('li', { class: 'box' },
      h('p', {}, h('b', { text: packName(pack) }), ' ', h('small', { class: 'muted', text: pack.version }),
        have && h('small', { class: 'tag', text: t('packs.have') })),
      h('button', { type: 'button', class: 'soft', 'data-f': `look-${pack.id}`, 'aria-label': `${t('packs.look')}: ${packName(pack)}`, onclick: () => look(pack.path), text: t('packs.look') }));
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
          extras(preview),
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
