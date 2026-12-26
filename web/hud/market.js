// The market: trades and know-how sold for credits by a server (docs/MARKET.md), then installed like any pack.
// The balance is what the server says now: the page keeps it nowhere and counts nothing itself.
import { api } from './api.js';
import { h } from './dom.js';
import { toControl } from './focus.js';
import { addTexts, locale, t, tn } from './i18n.js';
import { refusal, warning } from './forms.js';

const KINDS = ['trade', 'knowhow'];

const credits = (n) => tn('market.credits', n);
const euros = (cents) => new Intl.NumberFormat(locale(), { style: 'currency', currency: 'EUR' }).format(cents / 100);
// A price in credits never stands without its price in euros, as the server gave it.
const price = (item) => (item.price.credits
  ? t('market.price', { credits: credits(item.price.credits), euros: euros(item.price.eurCents) })
  : t('market.free'));

export function createMarket(actions, redraw) {
  let shown = null; // { items, credits, owned }
  let asked = 0; // only the answer to the last question counts
  let loading = false;
  let failed = '';
  let open = null; // the id of the item being looked at
  let confirming = false;
  let busy = false;
  let error = '';
  let unsure = false; // a yes that got no answer

  async function load() {
    loading = true;
    asked += 1;
    const mine = asked;
    try {
      await addTexts('market');
      const answer = await api('GET', '/api/market');
      if (mine !== asked) return;
      shown = answer;
      failed = '';
    } catch (refused) {
      if (mine !== asked) return;
      failed = refusal(refused.code);
    }
    loading = false;
    redraw();
  }

  function forget() {
    asked += 1;
    shown = null;
    loading = false;
    failed = '';
  }

  function show(id) {
    open = id;
    confirming = false;
    error = '';
    unsure = false;
    redraw();
  }

  const back = () => {
    const before = open;
    show(null);
    toControl(`item-${before}`);
  };

  const ask = (on) => {
    confirming = on;
    redraw();
    // The keyboard lands on the way out, not on the spending.
    toControl(on ? 'keep' : 'take');
  };

  // cost: the credits said yes to.
  async function take(item, cost = item.price.credits) {
    if (busy) return;
    busy = true;
    confirming = false;
    error = '';
    unsure = false;
    redraw();
    const result = await actions.save('POST', `/api/market/${item.id}/take`, { credits: cost, sha256: item.sha256 });
    busy = false;
    // Whatever happened, what is left and what is owned are the server's to say.
    forget();
    if (result.ok) {
      open = null;
      actions.openBook('packs', { path: result.data.path });
      return;
    }
    error = refusal(result.code);
    unsure = result.code === 'market_unreachable' || result.code === 'offline';
    redraw();
  }

  const installed = (state, item) => state.packs.some((p) => p.id === item.id);
  const tags = (state, item) => [
    shown.owned.includes(item.id) && h('small', { class: 'tag', text: t('market.owned') }),
    installed(state, item) && h('small', { class: 'tag', text: t('market.installed') }),
  ];

  const balance = () => h('p', {}, h('b', { text: t('market.balance', { credits: credits(shown.credits) }) }));

  const card = (state, item) => h('li', { class: 'box' },
    h('p', {}, h('b', { text: item.name }), ' ', tags(state, item)),
    h('p', { text: item.about }),
    h('p', { class: 'muted', text: price(item) }),
    h('button', { type: 'button', class: 'soft', 'data-f': `item-${item.id}`, 'aria-label': `${t('market.look')}: ${item.name}`, onclick: () => show(item.id), text: t('market.look') }));

  // What can be done with the item: nothing is ever spent without a yes.
  function deal(item) {
    const { credits: cost } = item.price;
    const owned = shown.owned.includes(item.id);
    const button = (kind, f, text, onclick, disabled = false) => h('button', { type: 'button', class: kind, 'data-f': f, disabled: disabled || busy, onclick, text });
    // No price was agreed to: should the server ask for one, it is another price, and nothing is spent.
    if (owned) return button('primary', 'take', t('market.again'), () => take(item, 0));
    if (shown.credits < cost) {
      return [warning(t('market.short', { have: credits(shown.credits), price: price(item) })), button('primary', 'take', t('market.take'), null, true)];
    }
    if (!cost) return button('primary', 'take', t('market.take'), () => take(item));
    if (!confirming) return button('primary', 'take', t('market.take'), () => ask(true));
    return h('div', { class: 'box confirm' },
      h('p', { text: t('market.confirm', { price: price(item), left: credits(shown.credits - cost) }) }),
      h('div', { class: 'row' }, button('primary', 'yes', t('market.yes'), () => take(item)), button('soft', 'keep', t('market.no'), () => ask(false))));
  }

  const sheet = (state, item) => [
    h('h3', { text: item.name }),
    h('p', { class: 'muted', text: t(`market.kind.${item.kind}`) }),
    h('p', { class: 'muted', text: t('market.by', { author: item.author, version: item.version }) }),
    h('p', {}, tags(state, item)),
    h('p', { text: item.about }),
    item.details && h('p', { class: 'asked' }, h('span', { text: item.details })),
    h('p', {}, h('b', { text: price(item) })),
    balance(),
    h('p', { class: 'muted', text: t('market.then') }),
    deal(item),
  ];

  const list = (state) => [
    h('p', { class: 'muted', text: t('market.explain') }),
    balance(),
    KINDS.flatMap((kind) => {
      const items = shown.items.filter((item) => item.kind === kind);
      return items.length ? [h('h3', { text: t(`market.group.${kind}`) }), h('ul', { class: 'cards' }, items.map((item) => card(state, item)))] : [];
    }),
    !shown.items.length && h('p', { class: 'muted', text: t('market.empty') }),
  ];

  return {
    key: (state) => [state.company.locale, state.packs.map((p) => [p.id, p.version])],
    reset() {
      forget();
      open = null;
      confirming = false;
      error = '';
      unsure = false;
    },
    escape() {
      if (confirming) ask(false);
      else if (open) back();
      else return false;
      return true;
    },
    draw({ state }) {
      if (!shown && !loading && !failed) load();
      const item = shown?.items.find((each) => each.id === open);
      return [
        open && h('button', { type: 'button', class: 'link', 'data-f': 'marketBack', onclick: back, text: t('market.back') }),
        warning(error),
        unsure && h('p', { class: 'muted', text: t('market.unsure') }),
        warning(failed),
        failed && h('button', { type: 'button', class: 'soft', 'data-f': 'again', onclick: () => { failed = ''; redraw(); }, text: t('market.retry') }),
        !shown ? !failed && h('p', { class: 'muted', text: t('piece.loading') })
          : item ? sheet(state, item) : list(state),
      ];
    },
  };
}
