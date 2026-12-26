// The reception takes the boss through the setting up, one question at a time: at the first visit, then whenever
// asked from the settings. It follows the list of steps.js. No AI and no key are needed.
import { edition } from './api.js';
import { avatar } from './avatar.js';
import { h, swap } from './dom.js';
import { field, money, readAmount, refusal, typedAmount, warning } from './forms.js';
import { createFolderBox } from './folders.js';
import { locale, t } from './i18n.js';
import { createKeyField } from './keyfield.js';
import { createOptions } from './options.js';
import { realNotice } from './real.js';
import { QUESTIONS, stepState } from './steps.js';

const AMOUNTS = ['dailyBudgetUsd', 'missionBudgetUsd'];
const END = 'end';
// Asked only of who wants real work: a key, folders and a limit mean nothing to the demonstration.
const FOR_REAL = ['key', 'folders', 'cap'];

export function createGuide(actions) {
  const el = h('section', { class: 'sheetview guide' });
  let state = null;
  let at = null;
  let moved = false; // another question: the keyboard goes to it
  let version = 0;
  let signature = '';
  let drafts = {};
  let error = null;
  let replacing = false; // a key is there, and another one is to be pasted
  let removing = false; // the key is about to be removed, not confirmed yet

  const redraw = () => { version += 1; actions.refresh(); };
  const options = createOptions(actions, redraw);
  const keyField = createKeyField(actions, redraw);
  const folders = createFolderBox(actions, redraw, options);

  const here = () => ({ realWork: edition.realWork, keys: Boolean(edition.keys), keyFromEnv: Boolean(options.get(state)?.keyFromEnv) });
  const statusOf = (id) => stepState(id, state, here());
  // Not yet the turn of this question: real work was not chosen.
  const ahead = (id) => FOR_REAL.includes(id) && state.settings.engine !== 'api' && !state.settings.setup?.real;
  const asked = () => QUESTIONS.filter((id) => !ahead(id) || id === at);
  const firstToDo = () => QUESTIONS.find((id) => !ahead(id) && statusOf(id).status === 'todo') ?? QUESTIONS[0];

  // What is typed or half chosen does not follow to another question.
  function forget() {
    drafts = {};
    error = null;
    replacing = false;
    removing = false;
    keyField.clear();
    folders.reset();
  }

  function go(id) {
    forget();
    at = id;
    moved = true;
    redraw();
  }

  const next = () => go(QUESTIONS.slice(QUESTIONS.indexOf(at) + 1).find((id) => !ahead(id)) ?? END);

  const setupOf = () => state.settings.setup ?? { answered: [], closed: false, real: false };

  // What the reception remembers, with the settings that go with the answer. -> true when the game took it
  async function record({ add, remove, real } = {}, patch = {}) {
    const setup = setupOf();
    const answered = [...setup.answered.filter((id) => id !== remove), ...(add && !setup.answered.includes(add) ? [add] : [])];
    const result = await actions.save('PATCH', '/api/settings', { ...patch, setup: { ...setup, answered, ...(real !== undefined && { real }) } });
    error = result.ok ? null : result.code === 'invalid' ? t(patch.dailyBudgetUsd === undefined ? 'settings.refused' : 'settings.refusedAmount') : refusal(result.code);
    if (error) redraw();
    return result.ok;
  }

  async function rename(name, answered) {
    const result = await actions.save('PATCH', '/api/company', { name });
    if (!result.ok) {
      error = refusal(result.code);
      redraw();
      return false;
    }
    return record(answered);
  }

  const button = (name, label, onclick, kind = 'soft') => h('button', { type: 'button', class: kind, 'data-f': name, onclick, text: label });

  // Real work starts here only, with everything said first.
  const notice = () => realNotice(state, {
    cap: 'guide.realCap',
    start: async () => { if (await record({ add: 'mode', real: false }, { engine: 'api' })) next(); },
    stay: async () => { if (await record({ add: 'mode', real: false })) next(); },
  });
  const wanted = () => state.settings.setup?.real && state.settings.engine !== 'api' && state.apiKeyPresent;

  const questions = {
    mode: () => edition.realWork && [
      h('div', { class: 'row' },
        button('tryDemo', t('guide.demo'), async () => {
          if (await record({ add: 'mode', real: false }, state.settings.engine === 'demo' ? {} : { engine: 'demo' })) next();
        }, 'primary'),
        state.settings.engine !== 'api' && button('wantReal', t('guide.real'), async () => {
          if (!await record({ remove: 'mode', real: true })) return;
          // With a key, what it means is said here. Without one, its turn comes.
          if (!state.apiKeyPresent) go(QUESTIONS[QUESTIONS.indexOf('mode') + 1]);
          else actions.say(t('real.title'));
        })),
      wanted() && notice(),
    ],

    name: () => {
      const input = h('input', {
        type: 'text', id: 'guide-name', 'data-f': 'guideName', maxlength: 60, autocomplete: 'off', required: true,
        value: drafts.name ?? state.company.name, oninput: (e) => { drafts.name = e.target.value; },
      });
      return h('form', {
        onsubmit: async (event) => {
          event.preventDefault();
          if (input.value.trim() && await rename(input.value.trim(), { add: 'name' })) next();
        },
      }, field(t('welcome.name'), input), h('button', { type: 'submit', class: 'primary', 'data-f': 'keepName', text: t('guide.keepName') }));
    },

    key: (status) => {
      const fromEnv = here().keyFromEnv;
      if (!edition.keys || fromEnv) return fromEnv && status.status !== 'done' && h('p', { text: t('pause.env') });
      const present = state.apiKeyPresent && status.status === 'done';
      return [
        !present || replacing ? [
          h('p', { class: 'muted', text: t('guide.keyHow') }),
          keyField.draw(() => { replacing = false; }),
        ] : h('div', { class: 'row' }, button('replaceKey', t('guide.replaceKey'), () => { replacing = true; redraw(); })),
        wanted() && !replacing && notice(),
      ];
    },

    folders: () => state.folders && [
      state.settings.engine !== 'api' && h('div', { class: 'row' }, button('goMode', t('guide.goMode'), () => go('mode'))),
      folders.draw(state, state.settings.engine === 'api'),
      state.folders.length === 0 && h('div', { class: 'row' },
        button('nothing', t('guide.nothing'), async () => { if (await record({ add: 'folders' })) next(); }, 'primary')),
    ],

    cap: () => {
      if (!edition.realWork) return null;
      const inputs = AMOUNTS.map((name) => h('input', {
        type: 'text', inputmode: 'decimal', id: `guide-${name}`, 'data-f': `guide-${name}`, autocomplete: 'off',
        value: drafts[name] ?? typedAmount(state.settings[name]), oninput: (e) => { drafts[name] = e.target.value; },
      }));
      return h('form', {
        onsubmit: async (event) => {
          event.preventDefault();
          const patch = Object.fromEntries(AMOUNTS.map((name, i) => [name, readAmount(inputs[i].value)]));
          if (!await record({ add: 'cap' }, patch)) return;
          drafts = {};
          next();
        },
      },
      h('p', { class: 'muted', text: t('real.web') }),
      AMOUNTS.map((name, i) => field(t(`settings.${name}`), inputs[i])),
      h('button', { type: 'submit', class: 'primary', 'data-f': 'keepCap', text: t('guide.keepCap') }));
    },
  };

  const answered = (id) => Boolean(state.settings.setup?.answered.includes(id));

  // Taking an answer back. -> the button, or nothing when there is nothing to take back
  const undo = {
    mode: () => {
      const { engine, setup } = state.settings;
      if (engine !== 'api' && !setup?.real && !answered('mode')) return null;
      return button('undo', t('guide.undoMode'), async () => {
        if (await record({ remove: 'mode', real: false }, engine === 'demo' ? {} : { engine: 'demo' })) redraw();
      }, 'link');
    },
    name: () => {
      const { name, firstName = name } = state.company;
      const renamed = firstName !== name;
      if (!renamed && !answered('name')) return null;
      return button('undo', renamed ? t('guide.firstName', { name: firstName }) : t('guide.undoMode'), async () => {
        drafts = {};
        if (await (renamed ? rename(firstName, { remove: 'name' }) : record({ remove: 'name' }))) redraw();
      }, 'link');
    },
    key: () => {
      if (!edition.keys || here().keyFromEnv || !state.apiKeyPresent) return null;
      if (!removing) return button('undo', t('guide.removeKey'), () => { removing = true; redraw(); }, 'link');
      return h('div', { class: 'box confirm' },
        h('p', { text: t('guide.removeSure') }),
        h('div', { class: 'row' },
          button('removeYes', t('guide.removeYes'), async () => {
            removing = false;
            const result = await actions.save('DELETE', '/api/key');
            error = result.ok ? null : refusal(result.code);
            redraw();
          }, 'primary'),
          button('removeNo', t('cancel'), () => { removing = false; redraw(); })));
    },
    // Each folder has its own button. This takes back "nothing more".
    folders: () => answered('folders') && !state.folders?.length && button('undo', t('guide.undoMode'), () => record({ remove: 'folders' }), 'link'),
    cap: () => {
      const usual = options.get(state)?.usualBudgets;
      const changed = usual && AMOUNTS.some((name) => state.settings[name] !== usual[name]);
      if (!edition.realWork || !(changed || answered('cap'))) return null;
      return button('undo', t('guide.undoCap', { day: money(usual?.dailyBudgetUsd ?? 0), max: money(usual?.missionBudgetUsd ?? 0) }), async () => {
        drafts = {};
        if (await record({ remove: 'cap' }, usual)) redraw();
      }, 'link');
    },
  };

  // Real work was chosen and has not begun: the line says it was taken, and what is still missing.
  const word = (status, id) => {
    if (status !== 'todo') return status;
    if (id === 'mode' && state.settings.setup?.real) return state.apiKeyPresent ? 'unsaid' : 'noKey';
    return ahead(id) ? 'later' : status;
  };
  const badge = (status, id) => h('small', { class: `state ${status}`, text: t(`guide.status.${word(status, id)}`) });

  function question() {
    const status = statusOf(at);
    return h('div', { class: 'box question', 'data-step': at },
      h('small', { class: 'muted', text: t('guide.count', { n: asked().indexOf(at) + 1, total: asked().length }) }),
      h('h3', { tabindex: -1, text: t(`guide.ask.${at}`) }),
      h('p', {}, badge(status.status, at), status.why && ' ', status.why && h('span', { text: t(status.why) })),
      questions[at](status),
      warning(error),
      h('div', { class: 'row' },
        button('pass', t(status.status === 'todo' ? 'guide.pass' : 'guide.next'), next),
        undo[at]()));
  }

  const end = () => h('div', { class: 'box question' },
    h('h3', { tabindex: -1, text: t('guide.endTitle') }),
    h('p', { text: t('guide.end') }),
    h('div', { class: 'row' }, button('finish', t('guide.finish'), actions.close, 'primary')));

  const list = () => h('ol', { class: 'steps', 'aria-label': t('guide.all') }, QUESTIONS.map((id) => {
    const { status } = statusOf(id);
    return h('li', {}, h('button', {
      type: 'button', class: 'soft', 'data-f': `step-${id}`, 'aria-current': id === at ? 'step' : null, onclick: () => go(id),
    }, h('span', { text: t(`guide.step.${id}`) }), badge(status, id)));
  }));

  return {
    el,
    // Asked for: it opens on the first question still to answer.
    open() {
      forget();
      at = null;
      moved = true;
      redraw();
    },
    // Left: nothing typed stays behind.
    reset() {
      forget();
      signature = '';
    },
    escape() {
      if (removing) {
        removing = false;
        redraw();
        return true;
      }
      return folders.escape();
    },
    update(ctx) {
      state = ctx.state;
      at ??= firstToDo();
      // Only what these questions show: a team at work must not redraw the field being written in.
      const next = JSON.stringify([locale(), at, version, options.version, state.settings.setup, state.settings.engine,
        AMOUNTS.map((name) => state.settings[name]), state.company.name, state.apiKeyPresent, state.pause?.reason, state.folders,
        state.rounds.filter((r) => r.active).length]);
      if (next === signature) return;
      signature = next;
      const host = state.employees.find((e) => e.roleId === 'receptionist');
      swap(el,
        h('div', { class: 'bar' }, h('button', { type: 'button', class: 'link', 'data-f': 'back', onclick: actions.close, text: t('guide.later') })),
        h('div', { class: 'host' },
          host && avatar(host, state.rooms.find((r) => r.id === host.roomId), 48),
          h('div', {}, h('h2', { text: t('guide.title') }), h('p', { class: 'muted', text: t('guide.who', { name: host?.name ?? '' }) }))),
        at === END ? end() : question(),
        list());
      // A control that vanished with the redraw must not leave the keyboard nowhere.
      if (moved || document.activeElement === document.body) {
        moved = false;
        el.querySelector('h3')?.focus({ preventScroll: true });
        el.scrollTop = 0;
      }
    },
  };
}
