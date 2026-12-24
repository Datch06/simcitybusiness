// Something to buy now, and something to save for: coins always have a use.
import { api } from './api.js';
import { h } from './dom.js';
import { number, t } from './i18n.js';
import { wishes } from './model.js';
import { createOptions } from './options.js';

const coin = () => h('i', { class: 'coin', 'aria-hidden': 'true' });

export function createWishes(actions) {
  let items = null;
  let wanted = '';
  const options = createOptions(actions, () => actions.refresh());

  function load(state) {
    const key = JSON.stringify([state.company.locale, state.packs.map((p) => [p.id, p.version])]);
    if (key === wanted) return;
    wanted = key;
    api('GET', '/api/shop').then((data) => { items = data.items; actions.refresh(); }).catch(actions.fail);
  }

  const pick = (state) => {
    load(state);
    const data = options.get(state);
    return items && data ? wishes(state, items, data) : null;
  };
  const nameOf = (w) => (w.kind === 'decor' ? w.item.name : t(`wish.${w.kind}`));
  const go = (w) => actions.openBook(w.kind === 'decor' ? 'decor' : 'team', w.kind === 'lounge' || w.kind === 'meeting' ? { build: true } : {});

  return {
    key: (state) => { const w = pick(state); return w && [w.now, w.later].map((x) => x && [x.kind, x.item?.itemId, x.price, x.missing, x.level]); },
    draw(state) {
      const found = pick(state);
      if (!found) return null;
      const line = (w, label, tail) => w && h('li', {}, h('button', { type: 'button', class: 'wish', 'data-f': `w${label}`, onclick: () => go(w) },
        h('small', { text: t(`wish.${label}`) }), h('b', { text: nameOf(w) }), h('span', {}, coin(), tail)));
      const { now, later } = found;
      return h('ul', { class: 'wishes', 'aria-label': t('wish.title') },
        line(now, 'now', now && number(now.price)),
        line(later, 'later', later && (later.level ? t('wish.level', { price: later.price, n: later.level }) : t('wish.missing', { price: later.price, missing: later.missing }))));
    },
  };
}
