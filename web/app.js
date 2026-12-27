// Wires the state, the 3D office and the panels together.
import { LANGUAGES, languageOfSystem } from './languages.js';
import { api, edition, listen } from './hud/api.js';
import { loadLooks } from './hud/avatar.js';
import { createComposer, holdFiles } from './hud/composer.js';
import { h, swap } from './hud/dom.js';
import { createDrawer } from './hud/drawer.js';
import { createFlat } from './hud/flat.js';
import { bookmark, toControl, toDesk } from './hud/focus.js';
import { createGuide } from './hud/guide.js';
import { failureText } from './hud/forms.js';
import { locale, packName, setLocale, t, spaced } from './hud/i18n.js';
import { followKeyboard } from './hud/keyboard.js';
import { currentItem, waiting } from './hud/model.js';
import { createPerson } from './hud/person.js';
import { createQueue } from './hud/queue.js';
import { createRoomChip } from './hud/roomchip.js';
import { createSaid, news } from './hud/said.js';
import { justOpened, reopened } from './hud/saving.js';
import { armSound, play, setSound } from './hud/sound.js';
import { startTour } from './hud/tour.js';
import { createTopbar } from './hud/topbar.js';

const LOOK_MS = 5000;
const ARRIVE_MS = 9000;
// How long an empty stage is bearable before the simple view fills it.
const EMPTY_MS = 900;
const $ = (id) => document.getElementById(id);
const view = { mode: 'queue', personId: null };
let state = null;
let scene = null;
let cardKey = null;
let later = [];
let known = null;
let ui = null;
let closeTour = () => false;
let chip = null;
// The way back to the control that led from the desk to a sheet.
let back = null;
// The visit waits for the questions of the reception to be over.
let tourDue = false;

const say = createSaid($('said'));

const context = () => {
  const items = waiting(state);
  const entry = currentItem(items, cardKey, later);
  cardKey = entry?.key ?? null;
  return { state, view, items, entry, locale: locale() };
};

function toast(text, kind = '', lasts = 3000) {
  const node = h('p', { class: `toast ${kind}`, text });
  for (const old of [...$('toasts').children]) if (old.textContent === spaced(text)) old.remove();
  $('toasts').append(node);
  while ($('toasts').children.length > 2) $('toasts').firstChild.remove();
  setTimeout(() => node.remove(), lasts);
}

const fail = (error) => toast(t(`error.${error.code}`) === `error.${error.code}` ? t('error.other') : t(`error.${error.code}`), 'bad');

// Every write goes through here: the outcome comes back on the live stream.
async function write(method, path, body) {
  try {
    const result = await api(method, path, body);
    await refresh();
    return result ?? true;
  } catch (error) {
    fail(error);
    await refresh().catch(() => {});
    return null;
  }
}

async function refresh() {
  await receive(await api('GET', '/api/state'));
}

// Shows a place of the office for a moment, then comes back. On a phone the office takes the top of the screen meanwhile.
let looking = null;

async function look(target, lasts = LOOK_MS) {
  stopLooking();
  document.body.dataset.look = '';
  looking = setTimeout(() => { stopLooking(); scene?.focus(view.personId ? `employee:${view.personId}` : null); }, lasts);
  // The view first takes its new size.
  await new Promise((next) => { requestAnimationFrame(() => requestAnimationFrame(next)); });
  scene?.focus(target);
}

function stopLooking() {
  clearTimeout(looking);
  looking = null;
  delete document.body.dataset.look;
}

function show(mode, personId = null) {
  chip?.close();
  stopLooking();
  if (view.mode === 'queue' && mode !== 'queue') back = bookmark();
  // A piece shown in full covers the desk: it is folded before anything else takes its place.
  if (mode !== 'queue') ui.queue.closeFull();
  const left = view.mode === 'setup' && mode !== 'setup';
  view.mode = mode;
  view.personId = personId;
  ui.person.reset();
  ui.drawer.reset();
  ui.guide.reset();
  scene?.focus(personId ? `employee:${personId}` : null);
  render();
  if (mode === 'queue') toDesk();
  else $('desk').querySelector('.person-panel h2, [role="tab"][aria-selected="true"]')?.focus({ preventScroll: true });
  if (left) putOff();
  if (mode === 'queue' && tourDue) {
    tourDue = false;
    closeTour = startTour($('overlay'), backToOffice);
  }
}

// Left once, by any way: the reception does not come forward by itself again.
function putOff() {
  const { setup } = state.settings;
  if (setup?.closed) return;
  write('PATCH', '/api/settings', { setup: { answered: setup?.answered ?? [], real: setup?.real ?? false, closed: true } });
}

// A sheet closed by the player: the keyboard goes back where it came from.
function close() {
  show('queue');
  back?.();
  back = null;
}
const backToOffice = () => { if (view.mode !== 'queue') close(); };

const actions = {
  context,
  refresh: () => render(),
  fail,
  say,
  close,
  openPerson: (id) => show('person', id),
  // The person at the reception asks the questions of the setting up.
  openGuide() {
    show('setup');
    ui.guide.open();
    const host = state.employees.find((e) => e.roleId === 'receptionist');
    if (host) scene?.focus(`employee:${host.id}`);
  },
  showItem(missionId) {
    cardKey = waiting(state).find((i) => i.data.missionId === missionId)?.key ?? cardKey;
    show('queue');
  },
  giveTo(id) {
    ui.composer.giveTo(id);
  },
  suggest(text) {
    ui.composer.write(text);
  },
  later() {
    later = [...later.filter((k) => k !== cardKey), cardKey];
    cardKey = null;
    render();
    toDesk();
  },
  async answer(id, text, remember) {
    if (await write('POST', `/api/questions/${id}/answer`, { text, remember })) {
      play('answer');
      toast(t(remember ? 'toast.rule' : 'toast.answered'));
    }
  },
  async decide(delivery, decision, note) {
    const { id, version, seal } = delivery;
    ui.queue.hush();
    if (decision === 'approve') play('approve');
    if (!await write('POST', `/api/deliveries/${id}/decide`, { version, seal, decision, note })) return false;
    if (decision === 'approve') return true;
    const spotted = state.deliveries.find((d) => d.id === id)?.flaw;
    play(spotted ? 'spotted' : decision);
    if (!spotted) toast(t(`toast.${decision}`));
    return true;
  },
  async create(mission) {
    const made = await write('POST', '/api/missions', mission);
    if (!made) return false;
    play('send');
    const who = state.employees.find((e) => e.id === made.employeeId);
    toast(t('toast.sent', { name: who?.name ?? '' }));
    return true;
  },
  stop: (id) => write('POST', `/api/missions/${id}/stop`),
  retry: (id, moreUsd) => write('POST', `/api/missions/${id}/retry`, moreUsd ? { moreUsd } : {}),
  resume: () => write('POST', '/api/work/resume', {}),
  // The words go back to the box. The job that stopped leaves once the new one is given.
  reword(mission) {
    ui.composer.write(mission.brief || mission.title, { employeeId: mission.employeeId, replaces: mission.id });
    // The page does not have its files any more: the new job needs them again.
    if (mission.attached) toast(t('attach.again', { names: mission.attached.map((f) => f.path.split('/').pop()).join(', ') }), '', 8000);
  },
  async claim(id) {
    if (await write('POST', `/api/quests/${id}/claim`)) play('coins');
  },
  // Someone new: their page opens, and the office shows where they will sit.
  welcome(who) {
    show('person', who.id);
    play('spotted');
    toast(t('hire.done', { name: who.name }), 'good');
    look(`room:${who.roomId}`);
  },
  look,
  // A new room: the office shows it.
  built(room) {
    play('spotted');
    toast(t('office.done', { name: room.name }), 'good');
    look(`room:${room.id}`);
  },
  // The team of a pack: the player watches them come in, then finds work to give them.
  arrived(pack) {
    const room = state.rooms.find((r) => r.id === pack.roomId);
    show('queue');
    play('spotted');
    ui.queue.tell({ kind: 'arrived', title: packName(pack), team: state.employees.filter((e) => e.roomId === pack.roomId), room });
    look(`room:${pack.roomId}`, ARRIVE_MS);
  },
  removeRule: (id) => write('DELETE', `/api/rules/${id}`),
  // For forms: the refusal is handed back, to be shown next to the field.
  async save(method, path, body) {
    try {
      const data = await api(method, path, body);
      await refresh();
      return { ok: true, data };
    } catch (error) {
      await refresh().catch(() => {});
      return { ok: false, code: error.code, message: error.message };
    }
  },
  sync: () => refresh().catch(fail),
  openBook(tab, params) {
    show('drawer');
    ui.drawer.open(tab, params);
    $('desk').querySelector('[role="tab"][aria-selected="true"]')?.focus({ preventScroll: true });
    if (tab === 'settings') actions.sync();
  },
  // Something approved, read again: from the box that says so, from the page of whoever did it, or from the book.
  openWork(id) {
    actions.openBook('work', { id });
    toControl('workTitle', $('desk'));
  },
  toast,
  compose() {
    show('queue');
    $('mission').focus();
  },
  async buy(item, roomId) {
    // A spot somewhere in the room: the office slides it to the nearest free place.
    const spread = (size) => Math.round((Math.random() - 0.5) * size * 10) / 10;
    const bought = await write('POST', '/api/shop/buy', { itemId: item.itemId, roomId, x: spread(7), z: spread(5), r: 0 });
    if (!bought) return;
    play('coins');
    toast(t('toast.bought', { name: item.name }), 'good');
    look(`decor:${bought.id}`);
  },
};

function render() {
  if (!state?.company || !ui) return;
  const ctx = context();
  document.title = `${ctx.items.length ? `(${ctx.items.length}) ` : ''}${state.company.name} · ${document.querySelector('meta[name="app-name"]').content}`;
  document.body.dataset.card = view.mode === 'queue' ? (ctx.entry?.type ?? 'quiet') : view.mode;
  ui.topbar(ctx);
  ui.composer.update(ctx);
  ui.flat?.(ctx);
  // Beside the 3D office, the same people and doors as buttons. The simple view has them already.
  $('keys').hidden = Boolean(ui.flat);
  if (!ui.flat) {
    $('keys').setAttribute('aria-label', t('scene.people'));
    ui.keys(ctx);
  }
  const part = { person: ui.person, drawer: ui.drawer, setup: ui.guide }[view.mode] ?? ui.queue;
  const desk = $('desk');
  if (desk.firstChild !== part.el) desk.replaceChildren(part.el);
  part.update(ctx);
}

// What just happened, told from the difference between two states.
function announce(before, after) {
  for (const delivery of after.deliveries) {
    const old = before.deliveries.find((d) => d.id === delivery.id);
    if (!delivery.decision || !old || old.decision) continue;
    const { flaw, reward } = delivery;
    const kind = delivery.decision === 'approve' ? (flaw ? 'missed' : 'approved') : flaw ? 'spotted' : null;
    if (reward) scene?.celebrate(delivery.employeeId, reward);
    if (!kind) continue;
    const employee = after.employees.find((e) => e.id === delivery.employeeId);
    ui.queue.tell({ kind, id: delivery.decision === 'approve' && delivery.id, title: delivery.title, employee, room: after.rooms.find((r) => r.id === employee?.roomId), flaw, ...reward });
  }
  for (const mission of after.missions) {
    const old = before.missions.find((m) => m.id === mission.id);
    if (mission.status !== 'failed' || old?.status === 'failed') continue;
    if (!mission.needsYou) toast(t('toast.failed', { title: mission.title, reason: failureText(mission.error) }), 'bad', 8000);
    // The card says the rest.
    else if (view.mode !== 'queue') toast(t('toast.stuck', { title: mission.title }), 'bad', 6000);
  }
  if (after.pause && !before.pause && view.mode !== 'queue') toast(t('pause.title'), 'bad', 6000);
  const { level } = after.company;
  if (level > before.company.level) {
    ui.queue.levelUp(level);
    // The new thing is shown at once, unless the player is busy elsewhere in the book.
    if (view.mode === 'queue') look(`mark:${level}`);
    else toast(t('toast.level', { n: level }), 'good');
  }
}

let language = Promise.resolve();

function receive(next) {
  if (!next.company) return welcome();
  if (state?.company && next.seq < state.seq) return undefined;
  const before = state;
  state = next;
  language = language.then(async () => {
    if (next.company.locale !== locale() || !ui) await setLocale(next.company.locale);
  }).then(() => {
    if (!ui) return;
    setSound(state.settings.sound);
    scene?.update(state);
    const items = waiting(state);
    const fresh = known ? items.filter((i) => !known.has(i.key)) : [];
    if (fresh.length) {
      play('arrive');
    }
    // Away from the desk, a job that stopped is already told by a passing message.
    const told = fresh.filter((i) => i.type !== 'trouble' || view.mode === 'queue');
    if (told.length) say(told.map(news).join(' '));
    known = new Set(items.map((i) => i.key));
    render();
  }).catch((error) => console.error(error));
  if (next.disk && before?.company && !before.disk && view.mode !== 'queue') language.then(() => toast(t(`error.${next.disk}`), 'bad', 8000));
  if (before?.company && next.seq > before.seq) language.then(() => announce(before, next));
  return language;
}

// The simple view, with one line saying why it is there, and the way to the office:
// 'slow' too slow on this device, 'light' not fetched to spare the connection, 'coming' on its way, 'late' built and
// not drawn yet, null no 3D at all.
function showFlat(why) {
  // An office on its way, or late to draw, stays behind the simple view, at its real size.
  const behind = why === 'coming' || why === 'late';
  $('view').hidden = !behind;
  $('flat').hidden = false;
  const note = why && h('div', { class: 'box slow', role: 'status' }, h('p', { text: t(`flat.${why === 'late' ? 'coming' : why}`) }),
    why !== 'coming' && h('button', {
      type: 'button', class: 'soft', 'data-f': 'back3d', text: t(why === 'slow' ? 'flat.back' : 'flat.open'),
      // Asked for by the player: it stays, however slow.
      onclick: why === 'late' ? reopen : () => { leaveFlat(); startScene(why === 'slow' ? { watched: false, quality: 'low' } : {}); },
    }));
  ui.flat = createFlat($('flat'), actions, note || null);
  render();
}

function leaveFlat() {
  // The same button is beside the office: the keyboard stays on it.
  const name = $('flat').contains(document.activeElement) && document.activeElement.dataset.f;
  $('flat').hidden = true;
  $('view').hidden = false;
  ui.flat = null;
  render();
  if (!name) return;
  toControl(name, $('keys'));
  if (!$('keys').contains(document.activeElement)) toDesk();
}

// First a lighter office, without shadows and less sharp. The simple view only if that is not enough.
function onSlow() {
  stopWaiting();
  const { quality } = scene.stats();
  scene.dispose();
  scene = null;
  if (quality === 'low') showFlat('slow');
  else startScene({ quality: 'low', arrival: false });
}

// An office that was built and has drawn nothing after this long, with the window shown, leaves its place to the
// simple view. Counted in turns of the timer, not on the clock: a machine that is only slow holds the turns back too.
const PICTURE_TURNS = 10;
const TURN_MS = 500;
let pictureWait = null;

function stopWaiting() {
  clearInterval(pictureWait);
  pictureWait = null;
}

// The office stays behind the simple view, and takes its place back if it ends by drawing.
function awaitPicture() {
  stopWaiting();
  let turns = 0;
  pictureWait = setInterval(() => {
    if (document.hidden) return;
    turns += 1;
    if (turns < PICTURE_TURNS) return;
    stopWaiting();
    if (ui.flat) leaveFlat();
    showFlat('late');
  }, TURN_MS);
}

// Asked for again by the player: the office that drew nothing is thrown away.
function reopen() {
  stopWaiting();
  scene?.dispose();
  scene = null;
  leaveFlat();
  startScene();
}

async function startScene({ watched = true, quality, arrival } = {}) {
  const empty = setTimeout(() => showFlat('coming'), EMPTY_MS);
  try {
    if (new URLSearchParams(location.search).has('flat')) throw new Error('flat view asked');
    const { createScene } = await import('./scene/index.js');
    let drawn = false;
    scene = await createScene($('view'), {
      locale: locale(),
      t,
      quality,
      arrival,
      onSlow: watched ? onSlow : undefined,
      onDraw() {
        drawn = true;
        stopWaiting();
        if (ui.flat) leaveFlat();
      },
      onPick(hit) {
        if (hit.type === 'employee') actions.openPerson(hit.id);
        else if (hit.type === 'boss') show('queue');
        else if (hit.type === 'lot') actions.openBook('team', { build: true });
        else if (hit.type === 'soon') actions.openBook('goals');
        else if (hit.type === 'room') chip.show(state.rooms.find((r) => r.id === hit.id));
      },
    });
    scene.update(state);
    if (!drawn) awaitPicture();
  } catch (error) {
    console.warn(error);
    stopWaiting();
    showFlat(null);
  } finally {
    clearTimeout(empty);
  }
}

// The office, then the visit. The visit does not wait for an office that takes its time.
async function openOffice() {
  if (edition.light) showFlat('light');
  else await Promise.race([startScene(), new Promise((next) => { setTimeout(next, EMPTY_MS); })]);
  if (view.mode === 'setup') tourDue = true;
  else closeTour = startTour($('overlay'), backToOffice);
}

let welcoming = false;

async function welcome() {
  if (welcoming) return;
  welcoming = true;
  await setLocale(languageOfSystem(navigator.language));
  drawWelcome('');
}

// Drawn again when another language is picked, with what was typed.
function drawWelcome(typed) {
  const name = h('input', { type: 'text', id: 'company', maxlength: 60, required: true, autocomplete: 'off', value: typed });
  // Each language under its own name: found by somebody who cannot read the rest.
  const choice = h('select', {
    id: 'welcome-locale',
    onchange: async (event) => {
      await setLocale(event.target.value);
      drawWelcome(name.value);
      $('welcome-locale').focus();
    },
  }, LANGUAGES.map((l) => h('option', { value: l.code, lang: l.code, text: l.name, selected: l.code === locale() })));
  swap($('overlay'), h('div', { class: 'welcome' }, h('form', {
    onsubmit: async (event) => {
      event.preventDefault();
      if (!name.value.trim()) return;
      try {
        await api('POST', '/api/company', { name: name.value.trim(), locale: locale(), template: 'starter' });
        // The name was just asked: the reception does not ask it again, unless this is refused.
        if (edition.keys) await api('PATCH', '/api/settings', { setup: { answered: ['name'], closed: false, real: false } }).catch(() => {});
        location.reload();
      } catch (error) {
        fail(error);
      }
    },
  }, h('h1', { text: t('welcome.title') }), h('label', { for: 'company', text: t('welcome.name') }), name,
  h('button', { type: 'submit', class: 'primary', text: t('welcome.start') }),
  h('label', { for: 'welcome-locale', text: t('language') }), choice)));
  name.focus();
}

function busyWith(data) {
  const who = state?.employees.find((e) => e.id === data.employeeId);
  if (!who) return;
  who.activity = data.text;
  scene?.activity(data);
  if (view.mode === 'person' && view.personId === who.id) ui.person.update(context());
}

async function start() {
  armSound();
  followKeyboard();
  holdFiles(window);
  await loadLooks();
  const first = await api('GET', '/api/state');
  if (!first.company) return welcome();
  await setLocale(first.company.locale);
  state = first;
  setSound(state.settings.sound);
  ui = {
    topbar: createTopbar($('top'), {
      onOffice: () => (view.mode === 'drawer' ? close() : show('drawer')),
      onSpent: () => actions.openBook('settings'),
      onSound: () => write('PATCH', '/api/settings', { sound: !state.settings.sound }),
    }),
    composer: createComposer($('composer'), actions),
    queue: createQueue(actions),
    person: createPerson(actions),
    drawer: createDrawer(actions),
    guide: createGuide(actions),
    flat: null,
    keys: createFlat($('keys'), actions),
  };
  chip = createRoomChip($('stage'), (roomId) => actions.openBook('team', { roomId }));
  known = new Set(waiting(state).map((i) => i.key));
  render();
  listen({
    change: receive,
    activity: busyWith,
    lost: () => toast(t('error.offline'), 'bad'),
    back: () => refresh().catch(fail),
    reload: reopened,
  });
  const opened = justOpened();
  if (opened) toast(t('keep.opened', opened), 'good', 15_000);
  // The first visit of the installed game starts with the questions of the reception. A company the boss
  // already gave work to is not new, and the page that plays in the browser has nothing to set up.
  else if (edition.keys && !state.settings.setup?.closed && !state.missions.some((m) => m.from === 'boss')) actions.openGuide();
  openOffice();
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (closeTour()) return;
    // Out of the list laid over the office, which then goes out of sight.
    if ($('keys').contains(document.activeElement)) { toDesk(); return; }
    if (ui.queue.closeFull()) return;
    if (chip.close()) return;
    if (view.mode === 'drawer' && ui.drawer.escape()) return;
    if (view.mode === 'setup' && ui.guide.escape()) return;
    if (view.mode !== 'queue') close();
  });
  // "Working for N minutes" moves on its own. Past midnight, the jobs and the goal of the day are new.
  let today = new Date().toDateString();
  setInterval(() => {
    const day = new Date().toDateString();
    if (day === today) return render();
    today = day;
    return refresh().catch(() => {});
  }, 30000);
  return undefined;
}

// Settled once there is something to play with.
export const ready = start().catch(async (error) => {
  console.error(error);
  await setLocale('en').catch(() => {});
  fail(error);
});
