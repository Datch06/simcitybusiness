// "Waiting for you": one card at a time. This is where the game is played.
import { avatar } from './avatar.js';
import { createDiskNotice } from './disk.js';
import { h, swap } from './dom.js';
import { toControl, toDesk } from './focus.js';
import { t, tn } from './i18n.js';
import { failureText, money } from './forms.js';
import { createGoal } from './goals.js';
import { createIdeas } from './ideas.js';
import { createLevelUp } from './levels.js';
import { beyondTitle, lastVisit, notStarted, onHold, personStatus, previousNote, previousVersion } from './model.js';
import { createPause } from './pause.js';
import { createPiece, earlierFiles } from './piece.js';
import { createResult } from './result.js';
import { costText, troubleCard } from './trouble.js';
import { createWishes } from './wishes.js';
import { reportLine } from './report.js';

const STAMP_MS = 620;

function header(entry) {
  const { chief, employee, room, mission } = entry;
  const forSomeone = employee && chief && employee.id !== chief.id;
  return h('header', { class: 'who' },
    avatar(chief, room, 52),
    h('div', {},
      h('p', { class: 'name' }, h('b', { text: chief?.name ?? '' }), ' ', h('span', { text: [chief?.title, room?.name].filter(Boolean).join(' · ') })),
      h('h2', { tabindex: -1, text: mission?.title ?? '' }),
      forSomeone && h('p', { class: 'muted', text: t('card.workOf', { name: employee.name }) })));
}

function questionCard(entry, actions) {
  const q = entry.data;
  let busy = false;
  const remember = h('input', { type: 'checkbox', id: 'remember', 'data-f': 'remember' });
  const free = h('textarea', { rows: 2, maxlength: 8000, oninput: () => { remember.disabled = free.value.trim().length > 2000; }, id: 'free', 'data-f': 'free', placeholder: t('question.freeHint') });
  const send = async (text) => {
    if (busy || !text.trim()) return;
    busy = true;
    await actions.answer(q.id, text.trim(), remember.checked && !remember.disabled);
    busy = false;
  };
  const chiefSpeaks = q.chiefNote && entry.chief?.id !== entry.employee?.id;
  return [
    h('div', { class: 'body' },
      h('p', { class: 'ask', text: q.text }),
      chiefSpeaks && h('p', { class: 'advice' }, h('b', { text: t('question.advice', { name: entry.chief.name }) }), ' ', h('span', { text: q.chiefNote })),
      h('div', { class: 'answers' }, q.options.map((option, i) => h('button', {
        type: 'button', class: 'answer', 'data-f': `option${i}`, onclick: () => send(option),
      }, h('span', { text: option }), option === q.suggestion && h('em', { text: t('question.suggested') })))),
      h('form', { class: 'free', onsubmit: (e) => { e.preventDefault(); send(free.value); } },
        h('label', { for: 'free', text: t('question.free') }), free,
        h('button', { type: 'submit', class: 'soft', 'data-f': 'freeSend', text: t('question.send') }))),
    // Not offered for a job that reads folders: its question may quote them.
    !entry.mission?.folders && h('footer', {},
      h('label', { class: 'check' }, remember, h('span', {}, h('b', { text: t('question.remember') }), h('small', { text: t('question.rememberHint') })))),
  ];
}

// What the chief said after reading it, and what the employee could not settle alone. Both come after the
// piece: one line before it says how many points there are, and leads to them. A chief who could not read
// it warns the player, who has to know that before reading.
function reading(state, { mission, data: d }) {
  if (mission?.engine !== 'api') {
    return { before: h('p', { class: 'advice', text: t('delivery.simulated') }) };
  }
  const told = d.review && h('p', { class: 'advice' }, h('b', { text: t(`review.${d.review.verdict}`, { name: d.review.by }) }), ' ', h('span', { text: d.review.note }));
  const list = h('div', { class: 'checks', tabindex: -1 }, h('b', { text: t('checks.title') }),
    d.checks?.length > 0 && h('ul', {}, d.checks.map((c) => h('li', { text: c }))),
    h('p', { class: 'muted', text: t(d.checks?.length ? 'checks.always' : 'checks.none') }));
  const go = () => {
    list.scrollIntoView({ block: 'nearest' });
    list.focus({ preventScroll: true });
  };
  const unread = d.review?.verdict === 'skipped';
  const files = mission.folders && h('div', { class: 'checks' }, h('b', { text: t('folders.readTitle') }),
    d.read?.length ? h('ul', {}, d.read.map((f) => h('li', { text: f.path }))) : h('p', { text: t('folders.readNone') }),
    h('p', { class: 'muted', text: t('folders.hadNoWeb') }));
  return {
    before: [unread && told, d.checks?.length > 0 && h('button', { type: 'button', class: 'link tochecks', 'data-f': 'toChecks', onclick: go, text: tn('checks.jump', d.checks.length) })],
    after: [!unread && told, list, files, reportLine()],
  };
}

export function deliveryCard(state, entry, actions, piece, stamp) {
  const d = entry.data;
  const note = previousNote(state, d);
  let asked = 'main';
  const foot = h('footer', {
    // Escape does what Cancel does, as long as nothing is written.
    onkeydown: (e) => {
      if (e.key !== 'Escape' || asked === 'main' || foot.querySelector('textarea')?.value) return;
      e.stopPropagation();
      cancel(asked);
    },
  });
  let busy = false;
  let readable = false;

  const decide = async (decision, word = '') => {
    if (busy) return;
    busy = true;
    if (decision === 'approve') stamp(true);
    if (!await actions.decide(d, decision, word)) stamp(false);
    busy = false;
  };

  // Changed their mind: back on the button that opened the question.
  const cancel = (mode) => {
    show('main');
    toControl(mode, foot);
  };
  const show = (mode) => {
    asked = mode;
    if (mode === 'fix') {
      const word = h('textarea', { rows: 3, maxlength: 2000, id: 'word', 'data-f': 'word', placeholder: t('fix.hint') });
      const back = h('button', { type: 'submit', class: 'fix', disabled: true, 'data-f': 'sendBack', text: t('fix.send') });
      word.addEventListener('input', () => { back.disabled = !word.value.trim(); });
      swap(foot, h('form', { class: 'fixform', onsubmit: (e) => { e.preventDefault(); if (word.value.trim()) decide('fix', word.value.trim()); } },
        h('label', { for: 'word', text: t('fix.label') }), word,
        h('div', { class: 'row' }, back, h('button', { type: 'button', class: 'link', onclick: () => cancel('fix'), text: t('cancel') }))));
      word.focus();
      return;
    }
    if (mode === 'drop') {
      const sure = h('button', { type: 'button', class: 'drop', 'data-f': 'sure', onclick: () => decide('drop'), text: t('drop.confirm') });
      swap(foot, h('p', { class: 'stakes', text: t('drop.warning') }),
        h('div', { class: 'row' }, sure, h('button', { type: 'button', class: 'link', onclick: () => cancel('drop'), text: t('cancel') })));
      sure.focus();
      return;
    }
    swap(foot,
      h('p', { class: 'stakes' }, h('b', { text: t('delivery.stakesTitle') }), ' ', h('span', { text: t('delivery.stakes') })),
      h('div', { class: 'decide' },
        h('button', { type: 'button', class: 'approve', disabled: !readable, 'data-f': 'approve', onclick: () => decide('approve'), text: t('delivery.approve') }),
        h('button', { type: 'button', class: 'fix', 'data-f': 'fix', onclick: () => show('fix'), text: t('delivery.fix') }),
        h('button', { type: 'button', class: 'drop', 'data-f': 'drop', onclick: () => show('drop'), text: t('delivery.drop') })));
  };
  show('main');
  // No approval before the piece is on screen.
  piece.ready.then((ok) => {
    readable = ok;
    const button = foot.querySelector('[data-f="approve"]');
    if (button) button.disabled = !ok;
  });

  const mission = { brief: beyondTitle(entry.mission) };
  const { before, after } = reading(state, entry);
  return [
    h('div', { class: 'body', tabindex: 0 },
      d.version > 1 && h('p', { class: 'advice' }, h('b', { text: t('delivery.version', { n: d.version }) }), ' ',
        h('span', { text: note ? t('delivery.youAsked', { note }) : '' })),
      mission.brief && h('p', { class: 'asked' }, h('b', { text: t('delivery.asked') }), ' ', h('span', { text: mission.brief })),
      h('p', { class: 'muted', text: d.summary }),
      before,
      piece.el,
      earlierFiles(previousVersion(state, d)),
      after,
      costText(entry.mission) && h('p', { class: 'muted', text: costText(entry.mission) })),
    foot,
  ];
}

// The newest jobs that have not started yet, and what each one is waiting for.
function held(state) {
  const all = notStarted(state);
  if (!all.length) return [];
  const line = ({ mission, employee, blocker, why }) => h('li', {},
    h('b', { text: mission.title }),
    h('small', { text: t(`held.${why}`, { name: employee?.name ?? '', other: blocker?.title ?? '', n: state.settings.concurrency }) }));
  return [h('h3', { text: t('held.title') }), h('ul', {}, all.slice(-2).reverse().map(line)),
    all.length > 2 && h('p', { class: 'muted', text: t('held.more', { n: all.length - 2 }) })];
}

// Shown when nothing waits: who is busy, in a few words, and what could be asked next.
function quiet(state, actions, ideas, wishes) {
  const held = new Set(onHold(state).map((m) => m.employeeId));
  const active = state.employees.filter((e) => e.status === 'working' || e.status === 'waiting');
  const busy = active.filter((e) => !held.has(e.id));
  const withChief = state.questions.filter((q) => !q.answer && q.level === 'chief').length;
  const stuck = state.employees.map((e) => [e, personStatus(state, e)]).filter(([, status]) => status.kind === 'stuck');
  const row = (e, line, kind) => {
    const room = state.rooms.find((r) => r.id === e.roomId);
    return h('li', {}, h('button', { type: 'button', class: `person ${kind}`, 'data-f': `p${e.id}`, onclick: () => actions.openPerson(e.id) },
      avatar(e, room, 36), h('span', {}, h('b', { text: e.name }), h('small', { text: line }))));
  };
  const back = lastVisit(state);
  const title = back ? t('quiet.back', { n: state.company.day }) : t(active.length ? 'quiet.title' : 'quiet.free');
  return h('div', { class: 'quiet' },
    h('h2', { tabindex: -1, text: title }),
    back?.approved > 0 && h('p', { text: tn('quiet.last', back.approved) }),
    h('p', { class: 'muted', text: busy.length || !held.size ? (busy.length ? tn('quiet.busy', busy.length) : t('quiet.idle')) : tn('quiet.onHold', held.size) }),
    withChief > 0 && h('p', { class: 'muted', text: tn('quiet.withChief', withChief) }),
    h('ul', {}, stuck.slice(-3).map(([e, status]) => row(e, failureText(status.mission.error), 'stuck')),
      active.slice(0, 5).map((e) => {
        const m = state.missions.find((x) => x.id === e.missionId);
        return row(e, [m?.title, m?.costUsd > 0 && money(m.costUsd)].filter(Boolean).join(' · '), 'busy');
      })),
    ideas.draw(state),
    wishes.draw(state));
}

export function createQueue(actions) {
  const count = h('p', { class: 'count' });
  const slot = h('div', { class: 'slot' });
  const waitingJobs = h('div', { class: 'held', role: 'status', hidden: true });
  let heldShown = '';
  const goal = createGoal(actions);
  const ideas = createIdeas(actions);
  const wishes = createWishes(actions);
  const disk = createDiskNotice();
  const pause = createPause(actions);
  const levelUp = createLevelUp(actions);
  const result = createResult(actions);
  const el = h('section', { class: 'queue', 'aria-label': t('queue.title') }, levelUp.el, disk.el, pause.el, goal.el, result.el, count, waitingJobs, slot);
  let shown = null;
  let piece = null;
  let full = false;
  let stampedUntil = 0;

  // The stamp lands on the piece before the next card comes.
  const stamp = (on) => {
    slot.querySelector('.card')?.classList.toggle('stamped', on);
    stampedUntil = on ? performance.now() + STAMP_MS : 0;
    if (on) setTimeout(actions.refresh, STAMP_MS + 20);
  };

  const setFull = (value) => {
    // What the piece covers cannot be reached: the keyboard would be lost behind it.
    if (value !== full) for (const id of ['top', 'stage', 'composer']) document.getElementById(id)?.toggleAttribute('inert', value);
    full = value;
    el.classList.toggle('full', value);
    const button = el.querySelector('[data-f="full"]');
    if (button) button.textContent = t(value ? 'piece.smaller' : 'piece.bigger');
  };

  return {
    el,
    closeFull: () => (full ? (setFull(false), true) : false),
    tell: result.show,
    hush: result.close,
    levelUp: levelUp.show,
    update(ctx) {
      const { state, items, entry } = ctx;
      if (performance.now() < stampedUntil) return undefined;
      // Read before anything is redrawn: a redraw can take the focused control away, or hide it.
      const hadFocus = Boolean(shown) && el.contains(document.activeElement);
      const lost = () => hadFocus && (!el.contains(document.activeElement) || Boolean(document.activeElement.closest('[hidden]')));
      goal.update(ctx);
      disk.update(ctx);
      pause.update(ctx);
      el.setAttribute('aria-label', t('queue.title'));
      const heldKey = JSON.stringify([ctx.locale, notStarted(state).map((j) => [j.mission.id, j.why, j.blocker?.id])]);
      if (heldKey !== heldShown) {
        heldShown = heldKey;
        const lines = held(state);
        waitingJobs.hidden = !lines.length;
        swap(waitingJobs, lines);
      }
      count.hidden = !items.length;
      swap(count, h('b', { text: t('queue.title') }),
        items.length > 1 && h('span', { class: 'more', text: tn('queue.more', items.length - 1) }),
        items.length > 1 && h('button', { type: 'button', class: 'link', 'data-f': 'later', onclick: actions.later, text: t('queue.later') }),
        entry?.type === 'delivery' && h('button', {
          type: 'button', class: 'link bigger', 'data-f': 'full', onclick: () => setFull(!full),
          text: t(full ? 'piece.smaller' : 'piece.bigger'),
        }));
      const key = entry ? `${entry.key}:${ctx.locale}:${entry.type === 'trouble' ? `${entry.mission.error}:${state.settings.missionBudgetUsd}:${state.settings.dailyBudgetUsd}` : ''}` : `quiet:${ctx.locale}:${JSON.stringify([
        state.employees.map((e) => [e.status, e.missionId]), state.missions.filter((m) => m.status === 'working').map((m) => m.costUsd), state.missions.filter((m) => m.status === 'failed').length, state.questions.filter((q) => !q.answer).length,
        ideas.key(state), wishes.key(state), state.settings.engine, state.energy.used >= state.energy.max, Boolean(lastVisit(state))])}`;
      if (key === shown) {
        if (lost()) toDesk();
        return undefined;
      }
      shown = key;
      piece?.dispose();
      piece = null;
      if (!entry || entry.type !== 'delivery') setFull(false);
      if (!entry) {
        swap(slot, quiet(state, actions, ideas, wishes));
        // The card that held the keyboard is gone: stay in this column.
        if (lost()) slot.querySelector('h2').focus({ preventScroll: true });
        return undefined;
      }
      if (entry.type === 'delivery') piece = createPiece(entry.data);
      const card = h('article', { class: `card ${entry.type}`, 'data-stamp': t('delivery.stamp') }, header(entry),
        entry.type === 'question' ? questionCard(entry, actions)
          : entry.type === 'trouble' ? troubleCard(state, entry, actions) : deliveryCard(state, entry, actions, piece, stamp));
      slot.replaceChildren(card);
      if (lost()) card.querySelector('h2').focus({ preventScroll: true });
      return undefined;
    },
  };
}

