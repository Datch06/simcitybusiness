// Settings: who does the work, what it may cost, how the game behaves.
import { edition } from './api.js';
import { h } from './dom.js';
import { toControl } from './focus.js';
import { createFolderBox } from './folders.js';
import { LANGUAGES, privacyPage } from '../languages.js';
import { t } from './i18n.js';
import { check, choices, command, field, money, readAmount, refusal, typedAmount, usualPrice, warning } from './forms.js';
import { createKeyField } from './keyfield.js';
import { takers } from './model.js';
import { realNotice } from './real.js';
import { createSaving } from './saving.js';
import { KEY_PAUSES } from './steps.js';

const ENGINES = ['demo', 'api'];
const AMOUNTS = ['dailyBudgetUsd', 'missionBudgetUsd'];

export function createSettings(actions, redraw, options) {
  let errors = {};
  let drafts = {};
  let asking = false; // real work was chosen, and not confirmed yet
  const saving = edition.saves && createSaving(edition.saves, redraw);
  const folders = createFolderBox(actions, redraw, options);
  const keyField = createKeyField(actions, redraw);
  let phone = null;
  let fetching = false;

  // Only a game with a phone link has this box, and only then is its file fetched.
  const phoneBox = (state) => {
    if (!state.phone || !edition.phone) return null;
    if (phone) return phone.draw();
    if (!fetching) {
      fetching = true;
      edition.phone().then((part) => { phone = part.createPhoneBox(redraw); redraw(); }).catch(() => { fetching = false; });
    }
    return null;
  };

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

  const confirmReal = (state) => realNotice(state, {
    start: async () => { await save('engine', 'api'); toControl('engine-api'); },
    stay,
  });

  const engineChoice = (state) => h('fieldset', {},
    h('legend', { text: t('settings.work') }),
    ENGINES.map((id) => h('label', { class: 'check' },
      h('input', { type: 'radio', name: 'engine', value: id, checked: (asking ? 'api' : state.settings.engine) === id, 'data-f': `engine-${id}`, onchange: () => choose(state, id) }),
      h('span', {}, h('b', { text: t(`engine.${id}`) }), h('small', { class: 'always', text: t(`engine.${id}.hint`) })))),
    warning(errors.engine));

  const keyBox = (state) => {
    const refused = KEY_PAUSES.includes(state.pause?.reason);
    if (state.apiKeyPresent && !refused) return h('p', { class: 'muted', text: t('key.present') });
    const known = options.get(state);
    const line = known?.keyCommand;
    // A key of the environment comes first: one pasted here would change nothing.
    const paste = edition.keys && !known?.keyFromEnv;
    const why = refused ? 'replace' : state.settings.engine === 'api' ? 'missingActive' : 'missingDemo';
    // No command: the program with its own window. Only the page takes the key there.
    return h('div', { class: 'box' },
      h('p', { class: state.settings.engine === 'api' ? 'warning' : '', text: t(known && !line ? `key.${why}.paste` : `key.${why}`) }),
      paste ? keyField.draw() : known?.keyFromEnv && h('p', { text: t('pause.env') }),
      line && command(line),
      line && h('p', { class: 'muted', text: t('key.where') }),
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

  const amount = (state, name) => {
    const input = h('input', {
      type: 'text', inputmode: 'decimal', id: name, 'data-f': name, autocomplete: 'off',
      value: drafts[name] ?? typedAmount(state.settings[name]), oninput: (e) => { drafts[name] = e.target.value; },
    });
    return h('form', {
      onsubmit: (e) => {
        e.preventDefault();
        save(name, readAmount(input.value));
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
      state.missions.filter((m) => m.costUsd > 0).map((m) => [m.id, m.costUsd]), options.version, state.folders, state.phone, fetching, phone?.version()],
    // Nothing pasted stays behind when the settings are left.
    leave() { keyField.clear(); phone?.reset(); },
    reset() { errors = {}; drafts = {}; asking = false; folders.reset(); keyField.clear(); saving?.reset(); phone?.reset(); },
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
        folders.draw(state, real),
      ];
      return [
        h('h3', { text: t('guide.title') }),
        h('div', { class: 'box' },
          h('p', { class: 'muted', text: t('guide.about') }),
          h('button', { type: 'button', class: 'soft', 'data-f': 'openGuide', onclick: () => actions.openGuide(), text: t('guide.openIt') })),
        work,
        phoneBox(state),
        saving ? saving.draw(actions, state) : edition.keeping?.(actions, redraw),
        h('h3', { text: t('settings.game') }),
        select('concurrency', [1, 2, 3, 4, 5, 6, 7, 8].map((n) => [String(n), String(n)]), String(state.settings.concurrency), Number),
        toggle(state, 'chiefAnswers'),
        edition.realWork && toggle(state, 'chiefReviews', t('settings.chiefReviewsHint')),
        toggle(state, 'sound'),
        field(t('language'), h('select', { id: 'locale', 'data-f': 'locale', onchange: (e) => save('locale', e.target.value) },
          LANGUAGES.map((l) => h('option', { value: l.code, lang: l.code, text: l.name, selected: l.code === state.company.locale }))), { error: errors.locale }),
        h('p', {}, h('a', { class: 'link', 'data-f': 'privacy', href: privacyPage(state.company.locale), target: '_blank', rel: 'noopener noreferrer', text: t('settings.privacy') })),
      ];
    },
  };
}
