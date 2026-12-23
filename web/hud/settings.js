// Settings: who does the work, what it may cost, how the game behaves.
import { h } from './dom.js';
import { LOCALES, t } from './i18n.js';
import { check, choices, command, field, money, refusal, warning } from './forms.js';

const ENGINES = ['demo', 'api'];
const AMOUNTS = ['dailyBudgetUsd', 'missionBudgetUsd'];

export function createSettings(actions, redraw, options) {
  let errors = {};
  let drafts = {};

  async function save(name, value) {
    errors = {};
    const result = await actions.save('PATCH', '/api/settings', { [name]: value });
    delete drafts[name];
    if (!result.ok) errors[name] = result.code === 'invalid' ? t(AMOUNTS.includes(name) ? 'settings.refusedAmount' : 'settings.refused') : refusal(result.code);
    redraw();
  }

  const engineChoice = (state) => h('fieldset', {},
    h('legend', { text: t('settings.work') }),
    ENGINES.map((id) => h('label', { class: 'check' },
      h('input', { type: 'radio', name: 'engine', value: id, checked: state.settings.engine === id, 'data-f': `engine-${id}`, onchange: () => save('engine', id) }),
      h('span', {}, h('b', { text: t(`engine.${id}`) }), h('small', { class: 'always', text: t(`engine.${id}.hint`) })))),
    warning(errors.engine));

  const keyBox = (state) => {
    if (state.apiKeyPresent) return h('p', { class: 'muted', text: t('key.present') });
    const line = options.get(state)?.keyCommand;
    return h('div', { class: 'box' },
      h('p', { class: state.settings.engine === 'api' ? 'warning' : '', text: t(state.settings.engine === 'api' ? 'key.missingActive' : 'key.missingDemo') }),
      line && command(line),
      h('p', { class: 'muted', text: t('key.where') }),
      h('button', { type: 'button', class: 'soft', 'data-f': 'recheck', onclick: actions.sync, text: t('key.check') }));
  };

  const spent = (state) => {
    const paid = state.missions.filter((m) => m.costUsd > 0).slice(-5).reverse();
    return h('div', { class: 'box' },
      h('p', {}, h('b', { text: t('spend.today', { amount: money(state.spend.todayUsd) }) })),
      paid.length > 0 && h('ul', { class: 'costs' }, paid.map((m) => h('li', {},
        h('span', { text: m.title }), h('small', { text: money(m.costUsd) })))),
      h('p', { class: 'muted', text: t('spend.estimate') }));
  };

  const amount = (state, name) => {
    const input = h('input', {
      type: 'text', inputmode: 'decimal', id: name, 'data-f': name, autocomplete: 'off',
      value: drafts[name] ?? String(state.settings[name]), oninput: (e) => { drafts[name] = e.target.value; },
    });
    return h('form', {
      onsubmit: (e) => {
        e.preventDefault();
        const typed = input.value.trim().replace(',', '.');
        save(name, typed && Number.isFinite(Number(typed)) ? Number(typed) : typed);
      },
    }, field(t(`settings.${name}`), input, { error: errors[name] }),
    h('button', { type: 'submit', class: 'soft', 'data-f': `save-${name}`, 'aria-label': t('settings.saveNamed', { name: t(`settings.${name}`) }), text: t('settings.save') }));
  };

  const select = (name, list, chosen, parse = (v) => v) => field(t(`settings.${name}`),
    h('select', { id: name, 'data-f': name, onchange: (e) => save(name, parse(e.target.value)) }, choices(list, chosen)),
    { error: errors[name] });

  const toggle = (state, name) => h('div', {},
    check({ checked: state.settings[name], 'data-f': name, onchange: (e) => save(name, e.target.checked) }, t(`settings.${name}`)),
    warning(errors[name]));

  return {
    key: (state) => [state.settings, state.company.locale, state.apiKeyPresent, state.spend,
      state.missions.filter((m) => m.costUsd > 0).map((m) => [m.id, m.costUsd]), options.version],
    reset() { errors = {}; drafts = {}; },
    draw({ state }) {
      const models = options.get(state)?.models ?? [state.settings.model];
      const real = state.settings.engine === 'api';
      return [
        h('p', { class: 'advice', role: 'status' }, h('b', { text: t('settings.active', { engine: t(`engine.${state.settings.engine}`) }) })),
        engineChoice(state),
        keyBox(state),
        real && spent(state),
        h('h3', { text: t('settings.money') }),
        !real && h('p', { class: 'muted', text: t('settings.moneyDemo') }),
        select('model', models.map((m) => [m, m]), state.settings.model),
        AMOUNTS.map((name) => amount(state, name)),
        h('h3', { text: t('settings.game') }),
        select('concurrency', [1, 2, 3, 4, 5, 6, 7, 8].map((n) => [String(n), String(n)]), String(state.settings.concurrency), Number),
        toggle(state, 'chiefAnswers'),
        toggle(state, 'sound'),
        field(t('language'), h('select', { id: 'locale', 'data-f': 'locale', onchange: (e) => save('locale', e.target.value) },
          choices(LOCALES.map((l) => [l, t(`language.${l}`)]), state.company.locale)), { error: errors.locale }),
      ];
    },
  };
}
