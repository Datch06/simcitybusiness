// The office book: journal, finished work, team, know-how, regular tasks, goals, decor, packs, market, house rules, settings. Out of the way until asked for.
import { api, edition } from './api.js';
import { h, swap } from './dom.js';
import { toControl } from './focus.js';
import { has, number, t } from './i18n.js';
import { road } from './levels.js';
import { createMarket } from './market.js';
import { createOptions } from './options.js';
import { createPacks } from './packs.js';
import { createRounds } from './rounds.js';
import { createSettings } from './settings.js';
import { createSkills } from './skills.js';
import { createTeam } from './team.js';
import { createWork } from './work.js';

// Know-how only serves real work: a page that cannot do any has no tab for it.
const TABS = ['journal', 'work', 'team', 'skills', 'rounds', 'goals', 'decor', 'packs', 'market', 'rules', 'settings']
  .filter((name) => name !== 'skills' || edition.realWork);

export function createDrawer(actions) {
  const el = h('section', { class: 'sheetview drawer' });
  let tab = 'journal';
  // No market tab until the game says it has a market.
  let tabs = TABS.filter((name) => name !== 'market');
  let signature = '';
  let items = null;
  let roomId = null;
  let version = 0;
  const redraw = () => { version += 1; actions.refresh(); };
  const options = createOptions(actions, redraw);
  // Panels with forms redraw only when what they show moves, so typing is not disturbed.
  const forms = {
    work: createWork(actions, redraw),
    team: createTeam(actions, redraw, options),
    skills: createSkills(actions, redraw),
    rounds: createRounds(actions, redraw),
    packs: createPacks(actions, redraw),
    market: createMarket(actions, redraw),
    settings: createSettings(actions, redraw, options),
  };

  function choose(name) {
    forms.settings.leave();
    tab = name;
    if (name === 'decor') items = null;
    // The balance is the server's: asked for again each time the market is opened.
    if (name === 'market') forms.market.reset();
    if (name === 'settings') actions.sync();
    actions.refresh();
  }

  // In a row of tabs, the arrows go from one to the next: only the open one is a stop of the Tab key.
  function arrows(event) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    const to = step ? (tabs.indexOf(tab) + step + tabs.length) % tabs.length
      : { Home: 0, End: tabs.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    choose(tabs[to]);
    toControl(`tab${tab}`, el);
  }

  const loadShop = async () => {
    items = (await api('GET', '/api/shop')).items;
    signature = '';
    actions.refresh();
  };

  const panels = {
    journal: ({ state }) => (state.journal.length
      ? h('ol', { class: 'journal' }, state.journal.slice(-60).reverse().map((line) => h('li', {},
        h('time', { datetime: line.at, text: new Date(line.at).toLocaleTimeString(document.documentElement.lang, { hour: '2-digit', minute: '2-digit' }) }),
        h('span', { text: line.text }))))
      : h('p', { class: 'muted', text: t('journal.empty') })),

    goals: ({ state }) => [
      road(state),
      h('h3', { text: t('goals.title') }),
      h('ul', { class: 'goals' }, [{ ...state.daily, id: 'daily' }, ...state.quests].map((q) => h('li', { class: q.id === 'daily' && 'today' },
        h('span', {}, h('b', { text: t(`quest.${q.id}`) }), h('progress', { max: q.goal, value: q.progress, 'aria-label': t(`quest.${q.id}`) }),
          h('small', { class: 'muted' }, `${q.progress} / ${q.goal} · `, h('i', { class: 'coin', 'aria-hidden': 'true' }), ` +${number(q.coins)}`)),
        q.claimed ? h('small', { class: 'tag approved', text: t('goals.done') })
          : h('button', {
            type: 'button', class: q.done ? 'primary' : 'soft', disabled: !q.done, 'data-f': `q${q.id}`, onclick: () => actions.claim(q.id),
            'aria-label': `${t('goals.claim')}: ${t(`quest.${q.id}`)}`, text: t('goals.claim'),
          })))),
      h('h3', { text: t('goals.badges') }),
      state.achievements.length
        ? h('ul', { class: 'badges' }, state.achievements.map((a) => h('li', { text: has(`badge.${a.id}`) ? t(`badge.${a.id}`) : a.id })))
        : h('p', { class: 'muted', text: t('goals.noBadge') }),
    ],

    decor: ({ state }) => {
      if (!items) { loadShop().catch(actions.fail); return h('p', { class: 'muted', text: t('piece.loading') }); }
      const rooms = state.rooms;
      if (!rooms.some((r) => r.id === roomId)) roomId = rooms.find((r) => r.kind === 'office')?.id ?? rooms[0]?.id;
      return [
        h('label', { class: 'pick' }, h('span', { text: t('decor.where') }),
          h('select', { 'data-f': 'room', onchange: (e) => { roomId = e.target.value; } },
            rooms.map((r) => h('option', { value: r.id, selected: r.id === roomId, text: r.name })))),
        h('ul', { class: 'shop' }, items.map((item) => {
          const locked = state.company.level < item.minLevel;
          return h('li', {}, h('span', { text: item.name }),
            h('button', {
              type: 'button', class: 'soft', 'data-f': `b${item.itemId}`, disabled: locked || state.company.coins < item.price,
              'aria-label': locked ? `${item.name}: ${t('decor.locked', { n: item.minLevel })}` : t('decor.buy', { name: item.name, price: item.price }),
              onclick: () => actions.buy(item, roomId),
            }, locked ? t('decor.locked', { n: item.minLevel }) : [h('i', { class: 'coin', 'aria-hidden': 'true' }), number(item.price)]));
        })),
      ];
    },

    rules: ({ state }) => [
      h('p', { class: 'muted', text: t('rules.explain') }),
      state.rules.length
        ? h('ul', { class: 'rules' }, state.rules.map((rule) => h('li', {}, h('span', { text: rule.text }),
          h('button', {
            type: 'button', class: 'link', 'data-f': `r${rule.id}`, onclick: () => actions.removeRule(rule.id),
            'aria-label': `${t('rules.remove')}: ${rule.text}`, text: t('rules.remove'),
          }))))
        : h('p', { class: 'muted', text: t('rules.empty') }),
    ],
  };

  return {
    el,
    reset() {
      signature = '';
      items = null;
      options.forget();
      for (const panel of Object.values(forms)) panel.reset();
    },
    open(name, params) {
      tab = name;
      forms[name]?.preset?.(params);
      redraw();
    },
    // Escape first closes what is open inside the tab.
    escape: () => Boolean(forms[tab]?.escape?.()),
    update(ctx) {
      const { state } = ctx;
      tabs = TABS.filter((name) => name !== 'market' || state.market);
      const form = forms[tab];
      const next = JSON.stringify([ctx.locale, tab, form ? form.key(state) : state.seq, items?.length, version]);
      if (next === signature) return;
      signature = next;
      const content = h('div', { class: 'content', id: 'tabpanel', role: 'tabpanel', tabindex: 0, 'aria-labelledby': `tab-${tab}` }, form ? form.draw(ctx) : panels[tab](ctx));
      const scroll = el.querySelector('.content')?.scrollTop ?? 0;
      const same = el.querySelector('.content')?.dataset.tab === tab;
      content.dataset.tab = tab;
      swap(el,
        h('div', { class: 'bar' }, h('button', { type: 'button', class: 'link', 'data-f': 'back', onclick: actions.close, text: t('back') })),
        h('div', { class: 'tabs', role: 'tablist', onkeydown: arrows }, tabs.map((name) => h('button', {
          type: 'button', role: 'tab', id: `tab-${name}`, 'data-f': `tab${name}`, 'aria-controls': 'tabpanel',
          'aria-selected': String(name === tab), tabindex: name === tab ? 0 : -1, onclick: () => choose(name), text: t(`tab.${name}`),
        }))),
        content);
      if (same) content.scrollTop = scroll;
      // A control that vanished with the redraw must not leave the keyboard nowhere.
      if (same && document.activeElement === document.body) content.focus({ preventScroll: true });
    },
  };
}
