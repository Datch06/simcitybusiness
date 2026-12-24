// Regular tasks: the jobs that come back on their own.
import { h } from './dom.js';
import { toControl } from './focus.js';
import { locale, t } from './i18n.js';
import { check, choices, field, money, refusal, usualPrice, warning } from './forms.js';
import { WEEK, clock, dayName, nextRun, schedule, takers } from './model.js';

export const scheduleText = (days, at) => {
  const { key, params } = schedule(days, at, locale());
  return t(key, params);
};

const blank = () => ({ title: '', brief: '', employeeId: null, days: WEEK.slice(0, 5), at: '09:00' });

const nextText = (round) => {
  const next = nextRun(round);
  return next && t('rounds.next', { day: dayName(next.day, locale()), time: clock(next.at, locale()) });
};

export function createRounds(actions, redraw) {
  let draft = blank();
  let error = '';
  let doomed = null;
  let refused = null; // { id, code } of a task that could not be resumed

  async function send(method, path, body, done, id = null) {
    error = '';
    refused = null;
    const result = await actions.save(method, path, body);
    if (result.ok) done?.();
    else if (id) refused = { id, code: result.code };
    else error = result.code === 'invalid' ? t('settings.refused') : refusal(result.code);
    redraw();
  }

  // Asking before a removal, and giving it up: the keyboard follows, on the safe button.
  const ask = (id) => {
    const before = doomed;
    doomed = id;
    redraw();
    toControl(id ? `keep-${id}` : `delete-${before}`);
  };

  const row = (state, round) => {
    const who = state.employees.find((e) => e.id === round.employeeId);
    const button = (kind, id, text, onclick) => h('button', {
      type: 'button', class: kind, 'data-f': `${id}-${round.id}`, 'aria-label': `${text}: ${round.title}`, onclick, text,
    });
    return h('li', { class: 'box' },
      h('p', {}, h('b', { text: round.title }), !round.active && h('small', { class: 'tag', text: t('rounds.paused') })),
      h('p', { class: 'muted', text: `${scheduleText(round.days, round.at)} · ${who?.name ?? (round.employeeId ? t('rounds.nobody') : round.roleTitle)}` }),
      round.active && h('p', { class: 'muted', text: nextText(round) }),
      !round.active && (round.paused || !who) && h('p', { class: 'advice', text: t(`rounds.why.${round.paused ?? 'hire'}`) }),
      refused?.id === round.id && warning(refusal(refused.code)),
      doomed === round.id
        ? h('div', { class: 'row' },
          button('drop', 'sure', t('rounds.sure'), () => send('DELETE', `/api/rounds/${round.id}`, undefined, () => { doomed = null; })),
          button('link', 'keep', t('cancel'), () => ask(null)))
        : h('div', { class: 'row' },
          button('soft', 'toggle', t(round.active ? 'rounds.pause' : 'rounds.resume'), () => send('PATCH', `/api/rounds/${round.id}`, { active: !round.active }, null, round.id)),
          button('link', 'delete', t('rounds.delete'), () => ask(round.id))));
  };

  function form(state) {
    const people = state.employees.filter((e) => e.roleId !== 'receptionist');
    if (!people.some((e) => e.id === draft.employeeId)) draft.employeeId = people[0]?.id;
    const preview = h('p', { class: 'advice', role: 'status' });
    const say = () => { preview.textContent = t('rounds.preview', { when: scheduleText(draft.days, draft.at) }); };
    say();
    const cost = state.settings.engine === 'api' && h('p', { class: 'advice' });
    const price = () => {
      if (!cost) return;
      const usual = usualPrice(state.quote, takers(state, { employeeId: draft.employeeId }));
      cost.textContent = t('rounds.cost', { usual, max: money(state.settings.missionBudgetUsd) });
    };
    price();
    const typed = (name, tag, props) => h(tag, {
      ...props, id: `round-${name}`, 'data-f': `round-${name}`, value: draft[name], oninput: (e) => { draft[name] = e.target.value; },
    });
    return h('form', {
      onsubmit: (e) => {
        e.preventDefault();
        const missing = !draft.title.trim() ? 'rounds.needTitle' : !draft.days.length ? 'rounds.needDay' : !draft.at ? 'rounds.needTime' : null;
        if (missing) { error = t(missing); redraw(); return; }
        send('POST', '/api/rounds', { ...draft, title: draft.title.trim() }, () => {
          draft = blank();
          actions.toast(t('rounds.done'), 'good');
        });
      },
    },
    field(t('rounds.what'), typed('title', 'input', { type: 'text', maxlength: 140, autocomplete: 'off' })),
    field(t('rounds.details'), typed('brief', 'textarea', { rows: 2, maxlength: 8000 })),
    field(t('rounds.who'), h('select', { id: 'round-who', 'data-f': 'round-who', onchange: (e) => { draft.employeeId = e.target.value; price(); } },
      choices(people.map((p) => [p.id, `${p.name}, ${p.title}`]), draft.employeeId))),
    h('fieldset', {}, h('legend', { text: t('rounds.days') }),
      h('div', { class: 'days' }, WEEK.map((day) => check({
        checked: draft.days.includes(day), 'data-f': `day-${day}`, 'aria-label': dayName(day, locale()),
        onchange: (e) => {
          draft.days = WEEK.filter((d) => (d === day ? e.target.checked : draft.days.includes(d)));
          say();
        },
      }, dayName(day, locale(), 'short'))))),
    field(t('rounds.time'), h('input', { type: 'time', id: 'round-at', 'data-f': 'round-at', value: draft.at, oninput: (e) => { draft.at = e.target.value; if (draft.at) say(); } })),
    preview,
    h('p', { class: 'muted', text: t('rounds.note') }),
    cost,
    warning(error),
    h('button', { type: 'submit', class: 'primary', 'data-f': 'addRound', text: t('rounds.add') }));
  }

  return {
    key: (state) => [state.company.locale, state.settings.engine === 'api' && [state.quote.usualUsd, state.quote.web.usualUsd, state.quote.searchers, state.settings.missionBudgetUsd], state.rounds.map(({ lastRunAt, ...r }) => [r, nextText({ ...r, lastRunAt })]), state.employees.map((e) => [e.id, e.name])],
    reset() { error = ''; doomed = null; refused = null; },
    escape() {
      if (!doomed) return false;
      ask(null);
      return true;
    },
    draw({ state }) {
      return [
        h('h3', { text: t('rounds.title') }),
        state.rounds.length
          ? h('ul', { class: 'cards' }, state.rounds.map((round) => row(state, round)))
          : h('div', { class: 'box' }, h('p', { text: t('rounds.empty') }),
            h('button', { type: 'button', class: 'soft', 'data-f': 'first', text: t('rounds.first'), onclick: () => document.getElementById('round-title').focus() })),
        h('h3', { text: t('rounds.new') }),
        form(state),
      ];
    },
  };
}
