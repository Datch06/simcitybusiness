// Settings: who does the work, what it may cost, how the game behaves.
import { edition } from './api.js';
import { h } from './dom.js';
import { toControl } from './focus.js';
import { LANGUAGES } from '../languages.js';
import { locale, t, tn } from './i18n.js';
import { check, choices, command, field, money, refusal, usualPrice, warning } from './forms.js';
import { takers } from './model.js';
import { createSaving } from './saving.js';

const ENGINES = ['demo', 'api'];
const AMOUNTS = ['dailyBudgetUsd', 'missionBudgetUsd'];

export function createSettings(actions, redraw, options) {
  let errors = {};
  let drafts = {};
  let asking = false; // real work was chosen, and not confirmed yet
  const saving = edition.saves && createSaving(edition.saves, redraw);

  async function save(name, value) {
    errors = {};
    asking = false;
    const result = await actions.save('PATCH', '/api/settings', { [name]: value });
    delete drafts[name];
    if (!result.ok) errors[name] = result.code === 'invalid' ? t(AMOUNTS.includes(name) ? 'settings.refusedAmount' : 'settings.refused') : refusal(result.code);
    redraw();
  }

  // Going back to the free demonstration is immediate. The other way costs money: said before, not after.
  function choose(state, id) {
    if (id === 'demo' && state.settings.engine === 'demo') { asking = false; redraw(); return; }
    if (id !== 'api') { save('engine', id); return; }
    asking = true;
    redraw();
    document.getElementById('start-real')?.scrollIntoView({ block: 'nearest' });
    // Said, not jumped to: the arrows are still going through the two choices.
    actions.say(t('real.title'));
  }

  // The box that asked goes away with its two buttons: back to the choice it was about.
  const stay = () => {
    asking = false;
    redraw();
    toControl('engine-demo');
  };

  function confirmReal(state) {
    const tasks = state.rounds.filter((r) => r.active).length;
    const open = state.missions.filter((m) => ['queued', 'working', 'question', 'review'].includes(m.status) && m.engine !== 'api').length;
    const amounts = { usual: usualPrice(state.quote, takers(state)), max: money(state.settings.missionBudgetUsd), day: money(state.settings.dailyBudgetUsd) };
    return h('div', { class: 'box confirm', id: 'start-real' },
      h('h3', { text: t('real.title') }),
      h('ul', {},
        h('li', { text: t('real.sent') }),
        h('li', { text: t('real.price', amounts) }),
        h('li', { text: t('real.cap', amounts) }),
        h('li', { text: t('real.limits') }),
        h('li', { text: t('real.web') }),
        open > 0 && h('li', { text: tn('real.demoJobs', open) }),
        tasks > 0 && h('li', { text: tn('real.tasks', tasks) })),
      !state.apiKeyPresent && h('p', { class: 'warning', text: t('real.keyFirst') }),
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'primary', disabled: !state.apiKeyPresent, 'data-f': 'startReal', onclick: async () => { await save('engine', 'api'); toControl('engine-api'); }, text: t('real.start') }),
        h('button', { type: 'button', class: 'soft', 'data-f': 'stayDemo', onclick: stay, text: t('real.stay') })));
  }

  const engineChoice = (state) => h('fieldset', {},
    h('legend', { text: t('settings.work') }),
    ENGINES.map((id) => h('label', { class: 'check' },
      h('input', { type: 'radio', name: 'engine', value: id, checked: (asking ? 'api' : state.settings.engine) === id, 'data-f': `engine-${id}`, onchange: () => choose(state, id) }),
      h('span', {}, h('b', { text: t(`engine.${id}`) }), h('small', { class: 'always', text: t(`engine.${id}.hint`) })))),
    warning(errors.engine));

  const keyBox = (state) => {
    const refused = ['key_refused', 'key_unsafe', 'key_invalid'].includes(state.pause?.reason);
    if (state.apiKeyPresent && !refused) return h('p', { class: 'muted', text: t('key.present') });
    const line = options.get(state)?.keyCommand;
    return h('div', { class: 'box' },
      h('p', { class: state.settings.engine === 'api' ? 'warning' : '', text: t(refused ? 'key.replace' : state.settings.engine === 'api' ? 'key.missingActive' : 'key.missingDemo') }),
      line && command(line),
      h('p', { class: 'muted', text: t('key.where') }),
      h('button', { type: 'button', class: 'soft', 'data-f': 'recheck', onclick: actions.sync, text: t('key.check') }));
  };

  const spent = (state) => {
    const paid = state.missions.filter((m) => m.costUsd > 0).slice(-5).reverse();
    return h('div', { class: 'box' },
      h('p', {}, h('b', { text: t('spend.today', { amount: money(state.spend.todayUsd) }) })),
      paid.length > 0 && h('p', { class: 'muted', text: t('spend.last') }),
      paid.length > 0 && h('ul', { class: 'costs' }, paid.map((m) => h('li', {},
        h('span', { text: m.title }), h('small', { text: money(m.costUsd) })))),
      h('p', { class: 'muted', text: t('spend.estimate') }));
  };

  // An amount as the player would type it: their decimal sign, no space between thousands.
  const typed = (value) => new Intl.NumberFormat(locale(), { useGrouping: false, maximumFractionDigits: 6 }).format(value);

  const amount = (state, name) => {
    const input = h('input', {
      type: 'text', inputmode: 'decimal', id: name, 'data-f': name, autocomplete: 'off',
      value: drafts[name] ?? typed(state.settings[name]), oninput: (e) => { drafts[name] = e.target.value; },
    });
    return h('form', {
      onsubmit: (e) => {
        e.preventDefault();
        const value = input.value.trim().replace(',', '.');
        save(name, value && Number.isFinite(Number(value)) ? Number(value) : value);
      },
    }, field(t(`settings.${name}`), input, { error: errors[name] }),
    h('button', { type: 'submit', class: 'soft', 'data-f': `save-${name}`, 'aria-label': t('settings.saveNamed', { name: t(`settings.${name}`) }), text: t('settings.save') }));
  };

  const select = (name, list, chosen, parse = (v) => v) => field(t(`settings.${name}`),
    h('select', { id: name, 'data-f': name, onchange: (e) => save(name, parse(e.target.value)) }, choices(list, chosen)),
    { error: errors[name] });

  const toggle = (state, name, hint) => h('div', {},
    check({ checked: state.settings[name], 'data-f': name, onchange: (e) => save(name, e.target.checked) }, t(`settings.${name}`), hint),
    warning(errors[name]));

  return {
    key: (state) => [state.settings, state.company.locale, state.apiKeyPresent, state.spend, state.pause?.reason, usualPrice(state.quote, takers(state)),
      state.rounds.filter((r) => r.active).length,
      state.missions.filter((m) => m.costUsd > 0).map((m) => [m.id, m.costUsd]), options.version],
    reset() { errors = {}; drafts = {}; asking = false; saving?.reset(); },
    draw({ state }) {
      const models = options.get(state)?.models ?? [state.settings.model];
      const real = state.settings.engine === 'api';
      const work = edition.realWork && [
        h('p', { class: 'advice', role: 'status' }, h('b', { text: t('settings.active', { engine: t(`engine.${state.settings.engine}`) }) })),
        engineChoice(state),
        keyBox(state),
        asking && !real && confirmReal(state),
        (real || state.missions.some((m) => m.costUsd > 0)) && spent(state),
        h('h3', { text: t('settings.money') }),
        !real && h('p', { class: 'muted', text: t('settings.moneyDemo') }),
        select('model', models.map((m) => [m, m]), state.settings.model),
        ...AMOUNTS.map((name) => amount(state, name)),
      ];
      return [
        work,
        saving ? saving.draw(actions, state) : edition.keeping?.(actions, redraw),
        h('h3', { text: t('settings.game') }),
        select('concurrency', [1, 2, 3, 4, 5, 6, 7, 8].map((n) => [String(n), String(n)]), String(state.settings.concurrency), Number),
        toggle(state, 'chiefAnswers'),
        edition.realWork && toggle(state, 'chiefReviews', t('settings.chiefReviewsHint')),
        toggle(state, 'sound'),
        field(t('language'), h('select', { id: 'locale', 'data-f': 'locale', onchange: (e) => save('locale', e.target.value) },
          LANGUAGES.map((l) => h('option', { value: l.code, lang: l.code, text: l.name, selected: l.code === state.company.locale }))), { error: errors.locale }),
      ];
    },
  };
}
