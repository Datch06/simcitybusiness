// Packs: ready-made teams that come with the game, what is installed, and a look inside before installing.
import { api, edition } from './api.js';
import { h } from './dom.js';
import { toControl } from './focus.js';
import { has, packName, t } from './i18n.js';
import { check, field, refusal, warning } from './forms.js';
import { packCard } from './packcard.js';
import { packContents } from './packview.js';

export function createPacks(actions, redraw) {
  let shipped = null;
  let loaded = '';
  let preview = null; // { path, report, bought }
  let path = '';
  let wanted = { openRooms: false, addRounds: false };
  let error = '';
  let doomed = null;
  let busy = false;
  let from = null; // the button that opened the preview
  const open = new Set();

  // Whether a team can come depends on the land: the cards are asked for again when it changes.
  const load = (state) => {
    const key = JSON.stringify([state.company.locale, state.company.level, state.rooms.length, state.packs.map((p) => [p.id, p.version])]);
    if (key === loaded) return;
    loaded = key;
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

  // Asking before a removal, and giving it up: the keyboard follows, on the safe button.
  const ask = (id) => {
    const before = doomed;
    doomed = id;
    redraw();
    toControl(id ? `keep-${id}` : `remove-${before}`);
  };

  const look = (folder, opener, bought = false) => send('POST', '/api/packs/check', { path: folder }, (report) => {
    from = opener;
    preview = { path: folder, report, bought };
    wanted = { openRooms: false, addRounds: false };
    queueMicrotask(() => { redraw(); focus('#pack-name'); });
  });

  const close = () => {
    preview = null;
    error = '';
    redraw();
    toControl(from);
  };

  // With a new office the team walks in: that is worth watching.
  const installed = (pack) => {
    preview = null;
    path = '';
    if (pack.roomId) actions.arrived(pack);
    else actions.toast(t('packs.done', { name: packName(pack) }), 'good');
  };
  const install = () => send('POST', '/api/packs/install', { path: preview.path, ...wanted }, installed);
  const add = (pack) => send('POST', '/api/packs/install', { path: pack.path, openRooms: pack.office.needed <= pack.office.free, addRounds: true }, installed);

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
          button('link', 'keep', t('cancel'), () => ask(null))]
        : button('link', 'remove', t('packs.remove'), () => ask(pack.id))));
  };

  function card(state, pack) {
    const have = state.packs.find((p) => p.id === pack.id);
    const room = state.rooms.find((r) => r.name === pack.room?.name);
    return packCard(pack, { here: Boolean(have) && !pack.office.needed, update: Boolean(have) && have.version !== pack.version }, {
      busy, open: open.has(pack.id),
      toggle: () => { if (!open.delete(pack.id)) open.add(pack.id); redraw(); },
      add: () => add(pack),
      look: () => look(pack.path, `look-${pack.id}`),
      visit: () => room && actions.look(`room:${room.id}`),
    });
  }

  return {
    key: (state) => [state.company.locale, state.company.level, state.rooms.length, state.packs],
    reset() { preview = null; error = ''; doomed = null; loaded = ''; },
    // A pack just taken at the market is looked at like any other.
    preset(params) { if (params?.path) look(params.path, 'tabpacks', true); },
    escape() {
      if (preview) close();
      else if (doomed) ask(null);
      else return false;
      return true;
    },
    draw({ state }) {
      if (preview) {
        return [
          h('button', { type: 'button', class: 'link', 'data-f': 'packBack', onclick: close, text: t('packs.back') }),
          packContents(preview.report),
          preview.bought && !preview.report.ok && warning(t('market.refused')),
          extras(preview),
          warning(error),
          h('div', { class: 'row' },
            h('button', { type: 'button', class: 'primary', 'data-f': 'install', disabled: !preview.report.ok, onclick: install, text: t('packs.install') }),
            h('button', { type: 'button', class: 'soft', 'data-f': 'cancel', onclick: close, text: t('cancel') })),
        ];
      }
      load(state);
      // Those who could still come are first.
      const here = (pack) => state.packs.some((p) => p.id === pack.id) && !pack.office.needed;
      const cards = shipped && [...shipped.filter((p) => !here(p)), ...shipped.filter(here)];
      return [
        h('p', { class: 'muted', text: t('packs.explain') }),
        warning(error),
        cards ? h('ul', { class: 'packs' }, cards.map((pack) => card(state, pack))) : h('p', { class: 'muted', text: t('piece.loading') }),
        state.packs.length > 0 && [h('h3', { text: t('packs.installed') }), h('ul', { class: 'cards' }, state.packs.map(installedRow))],
        edition.ownPacks && h('h3', { text: t('packs.own') }),
        edition.ownPacks && h('form', { onsubmit: (e) => { e.preventDefault(); if (path.trim()) look(path.trim(), 'pack-path'); else { error = t('packs.needPath'); redraw(); } } },
          field(t('packs.folder'), h('input', { type: 'text', id: 'pack-path', 'data-f': 'pack-path', autocomplete: 'off', spellcheck: 'false', value: path, oninput: (e) => { path = e.target.value; } }),
            { hint: t('packs.folderHint') }),
          h('button', { type: 'submit', class: 'soft', 'data-f': 'lookPath', text: t('packs.look') })),
      ];
    },
  };
}
