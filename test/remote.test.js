// The phone link from end to end (docs/PHONE.md): the game, the local relay and the phone's end, then what an
// attacker would try.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startGame } from '../src/game.js';
import { missionDir } from '../src/core/delivery.js';
import { prepareDemo } from '../src/demo-setup.js';
import demo from '../src/engines/demo.js';
import { PHONE_PAGE, RELAY, TOKEN_HEADER } from '../src/config.js';
import { ACTIONS, FILE_BYTES, PART_BYTES } from '../src/remote/actions.js';
import { createRemote, FILE, PAIRING_MS } from '../src/remote/computer.js';
import { createPhone } from '../src/remote/phone-end.js';
import { derive, newSecret, seal, toBytes, unseal } from '../src/remote/protocol.js';
import { relayAddress } from '../src/remote/relay-client.js';
import { startRelay } from '../scripts/fake-relay.js';
import { cleanup, request, tempDir, until } from '../scripts/testing.js';

demo.configure({ speed: 2000 });
const PAGE = 'http://127.0.0.1:9/phone/';

const memory = () => {
  let kept = null;
  return { load: () => structuredClone(kept), save: (value) => { kept = structuredClone(value); }, get kept() { return kept; } };
};

async function setUp(t, { on = true } = {}) {
  const relay = await startRelay({ limits: { waitMs: 200 } });
  cleanup(t, () => relay.close());
  const dir = tempDir(t);
  const game = await startGame({
    dir, port: 0, runner: { chiefDelayMs: 1 }, phone: { relay: relay.url, page: PAGE },
    prepare: (company) => { if (!company.state.company) prepareDemo(company, 'en'); },
  });
  cleanup(t, () => game.close());
  const origin = `http://127.0.0.1:${game.port}`;
  const local = async (method, target, body, headers = { origin, [TOKEN_HEADER]: game.token, 'content-type': 'application/json' }) => {
    const res = await request(game.port, { method, path: target, headers: { [TOKEN_HEADER]: game.token, ...(method !== 'GET' && headers) }, body: body && JSON.stringify(body) });
    return { status: res.status, ...JSON.parse(res.text) };
  };
  if (on) await local('PATCH', '/api/phone', { on: true });
  const secretOf = async () => {
    const made = await local('POST', '/api/phone/devices');
    return { id: made.id, secret: made.link.split('#')[1], link: made.link };
  };
  const aPhone = (options) => {
    const store = memory();
    return { store, phone: createPhone({ relay: relay.url, store, timeoutMs: 3000, resendMs: 300, ...options }) };
  };
  const linkOne = async () => {
    const { id, secret } = await secretOf();
    const one = aPhone();
    await one.phone.pair(secret, 'Test phone');
    await one.phone.ask('state');
    return { id, secret, ...one };
  };
  return { game, dir, relay, local, secretOf, aPhone, linkOne };
}

const events = (game) => game.company.state.seq;
const refused = (code) => (error) => error.code === code;
// What the computer did with a text given straight to the relay: nothing, if the company did not change.
async function inject(relay, link, text) {
  const response = await fetch(`${relay.url}/v1/${link.channel}/phone`, { method: 'POST', headers: { authorization: `Bearer ${link.pass}` }, body: text });
  await new Promise((next) => { setTimeout(next, 150); });
  return response.status;
}

test('off by default: no address is written, and a game with addresses calls nobody until switched on', async (t) => {
  assert.deepEqual([RELAY, PHONE_PAGE], ['', ''], 'the game is published with the phone link off');
  const plain = await startGame({ dir: tempDir(t), port: 0 });
  cleanup(t, () => plain.close());
  assert.equal(plain.company.view().phone, undefined);
  assert.equal((await request(plain.port, { path: '/api/phone', headers: { [TOKEN_HEADER]: plain.token } })).status, 404);

  const { local, relay, dir, game } = await setUp(t, { on: false });
  assert.equal(game.company.view().phone, true);
  assert.deepEqual(await local('GET', '/api/phone'), { status: 200, on: false, devices: [] });
  assert.equal((await local('POST', '/api/phone/devices')).error, 'phone_off');
  assert.equal(relay.seen.length, 0);
  assert.ok(!fs.existsSync(path.join(dir, FILE)));
});

test('only the page of the computer manages phones', async (t) => {
  const { local } = await setUp(t);
  for (const headers of [{}, { origin: 'http://evil.invalid' }]) {
    assert.equal((await local('POST', '/api/phone/devices', undefined, headers)).status, 403);
    assert.equal((await local('PATCH', '/api/phone', { on: false }, headers)).status, 403);
  }
});

test('a linked phone sees what waits, reads a piece and approves it', async (t) => {
  const { game, linkOne, local } = await setUp(t);
  const { phone, id } = await linkOne();
  const [listed] = (await local('GET', '/api/phone')).devices;
  assert.deepEqual([listed.id, listed.name, listed.linked], [id, 'Test phone', true]);

  await phone.ask('mission', { title: 'Write the welcome note', brief: 'Short.' });
  const seen = await until(() => game.company.state.deliveries.find((d) => !d.decision), { label: 'a piece' });
  const state = await phone.ask('state');
  const delivery = state.deliveries.find((d) => d.id === seen.id);
  assert.equal(state.real, false);
  const [first] = delivery.files;
  const part = await phone.ask('read', { delivery: delivery.id, path: first.path });
  assert.deepEqual(toBytes(part.data), new Uint8Array(fs.readFileSync(path.join(missionDir(game.company.dir, seen.missionId), first.path))));
  await assert.rejects(phone.ask('decide', { delivery: delivery.id, version: delivery.version, seal: 'x', decision: 'approve' }), refused('changed'));
  await phone.ask('decide', { delivery: delivery.id, version: delivery.version, seal: delivery.seal, decision: 'approve' });
  assert.equal(game.company.state.deliveries.find((d) => d.id === delivery.id).decision, 'approve');
});

test('a question of a chief is answered for this once, never as a house rule', async (t) => {
  const { game, linkOne } = await setUp(t);
  const { phone } = await linkOne();
  const { state } = game.company;
  const { id: employeeId, roomId } = state.employees.at(-1);
  game.company.emit('mission.created', { mission: { id: 'mq', title: 'Prices', brief: '', employeeId, roomId, from: 'boss', engine: 'demo' } });
  game.company.emit('mission.started', { id: 'mq' });
  game.company.emit('question.asked', { id: 'q1', missionId: 'mq', employeeId, text: 'Which price?', options: [], suggestion: null, level: 'boss', chiefNote: null });
  const rules = game.company.state.rules.length;
  await phone.ask('answer', { question: 'q1', text: 'Ten', remember: true });
  assert.equal(game.company.state.questions.find((q) => q.id === 'q1').answer.text, 'Ten');
  assert.equal(game.company.state.rules.length, rules);
});

test('nothing outside the closed list: no key, folder, limit, real work, pack or save', async (t) => {
  assert.deepEqual(Object.keys(ACTIONS), ['state', 'read', 'decide', 'answer', 'mission']);
  const { game, linkOne } = await setUp(t);
  const { phone } = await linkOne();
  const before = events(game);
  for (const name of ['settings', 'key', 'folders', 'openFolder', 'retry', 'resume', 'install', 'save', 'restore', 'export',
    'PATCH /api/settings', '__proto__', 'constructor', 'toString']) {
    await assert.rejects(phone.ask(name, { engine: 'api', dailyBudgetUsd: 1000 }), refused('phone_forbidden'), name);
  }
  assert.equal(events(game), before);
  // Extra fields of an allowed action are left aside: no folder, no room, no money.
  await phone.ask('mission', { title: 'A job', folders: ['f1'], files: [{ name: 'a.txt', text: 'x' }], missionBudgetUsd: 1000 });
  const mission = game.company.state.missions.find((m) => m.title === 'A job');
  assert.equal(mission.folders, undefined);
  assert.equal(mission.attached, undefined);
  assert.equal(game.company.state.settings.engine, 'demo');
  assert.equal(game.company.state.settings.missionBudgetUsd, 0.5);
  const state = JSON.stringify(await phone.ask('state'));
  for (const word of ['apiKey', 'folders', 'Budget', 'spend']) assert.ok(!state.includes(word), word);
});

test('a phone reads only the files of a piece that waits, and no big one', async (t) => {
  const { game, linkOne, dir } = await setUp(t);
  const { phone } = await linkOne();
  await phone.ask('mission', { title: 'Note' });
  const delivery = await until(() => game.company.state.deliveries.find((d) => !d.decision));
  for (const target of ['../../phone.json', `../../${FILE}`, 'nothing.md', '']) {
    await assert.rejects(phone.ask('read', { delivery: delivery.id, path: target }), refused('not_found'), target);
  }
  const [first] = delivery.files;
  const full = path.join(dir, 'missions', delivery.missionId, first.path);
  fs.writeFileSync(full, 'x'.repeat(PART_BYTES + 10));
  assert.equal((await phone.ask('read', { delivery: delivery.id, path: first.path, from: PART_BYTES })).data, Buffer.from('x'.repeat(10)).toString('base64url'));
  fs.writeFileSync(full, 'x'.repeat(FILE_BYTES + 1));
  await assert.rejects(phone.ask('read', { delivery: delivery.id, path: first.path }), refused('phone_too_big'));
});

test('an altered, replayed, reflected or late message does nothing', async (t) => {
  const { game, linkOne, relay, dir } = await setUp(t);
  const { phone, store } = await linkOne();
  await phone.ask('mission', { title: 'Once' });
  const sent = relay.seen.filter((r) => r.method === 'POST' && r.url.endsWith('/phone')).at(-1).body;
  const { link } = store.kept;
  const count = () => game.company.state.missions.filter((m) => m.title === 'Once').length;
  const computerSaid = relay.seen.filter((r) => r.method === 'POST' && r.url.endsWith('/computer')).length;
  await inject(relay, link, sent);
  const [number, iv, body] = sent.split('.');
  await inject(relay, link, `${Number(number) + 1000}.${iv}.${body}`);
  await inject(relay, link, `${number}.${iv}.${body.slice(0, -2)}${body.endsWith('AA') ? 'BB' : 'AA'}`);
  await inject(relay, link, 'nonsense');
  assert.equal(count(), 1);
  assert.equal(relay.seen.filter((r) => r.method === 'POST' && r.url.endsWith('/computer')).length, computerSaid, 'and nothing is answered');
  // Held back for an hour, or said by a clock that lies.
  const ask = { type: 'ask', id: 'late', do: 'mission', args: { title: 'Once' }, at: Date.now() - 3_600_000 };
  await inject(relay, link, await seal(link, 'up', store.kept.tx + 10_000, ask));
  assert.equal(count(), 1);
  // The number is on disk before the deed: a restart does not forget it.
  const kept = JSON.parse(fs.readFileSync(path.join(dir, FILE), 'utf8'));
  assert.ok(kept.devices[0].rx >= Number(number));
  if (process.platform !== 'win32') assert.equal(fs.statSync(path.join(dir, FILE)).mode & 0o777, 0o600);
});

test('a request said again, under a new number, is done once and answered the same', async (t) => {
  const { game, linkOne, relay, dir } = await setUp(t);
  const { store } = await linkOne();
  const { link } = store.kept;
  const answers = () => relay.seen.filter((r) => r.method === 'POST' && r.url.endsWith('/computer'));
  const before = answers().length;
  const ask = { type: 'ask', id: 'twice', do: 'mission', args: { title: 'Only one' }, at: Date.now() };
  for (const extra of [1, 2, 3]) await inject(relay, link, await seal(link, 'up', store.kept.tx + extra, ask));
  await until(() => answers().length === before + 3, { label: 'three answers' });
  assert.equal(game.company.state.missions.filter((m) => m.title === 'Only one').length, 1);
  const said = [];
  for (const { body } of answers().slice(before)) said.push((await unseal(link, 'down', body, 0)).message);
  assert.deepEqual(said.map((m) => [m.id, m.ok, m.value.id]), said.map(() => ['twice', true, said[0].value.id]));
  // It outlives a restart: it is in the file.
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, FILE), 'utf8')).devices[0].done.at(-1).id, 'twice');
});

test('a relay that lies or cuts changes nothing, and the link comes back', async (t) => {
  const { game, linkOne, relay } = await setUp(t);
  const { phone } = await linkOne();
  const before = events(game);
  relay.tamper = (text) => [text.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A'))];
  await assert.rejects(phone.ask('mission', { title: 'Lost' }), refused('phone_no_answer'));
  relay.tamper = null;
  relay.down = true;
  await assert.rejects(phone.ask('mission', { title: 'Lost' }), (e) => ['phone_no_relay', 'phone_no_answer'].includes(e.code));
  assert.equal(events(game), before);
  relay.down = false;
  // Said twice by the relay: done once.
  relay.tamper = (text, side) => (side === 'phone' ? [text, text] : [text]);
  await until(() => phone.ask('state'), { label: 'the link' });
  await phone.ask('mission', { title: 'Twice' });
  assert.equal(game.company.state.missions.filter((m) => m.title === 'Twice').length, 1);
});

test('a phone that was removed is not heard any more, and learns it', async (t) => {
  const { game, linkOne, local, relay } = await setUp(t);
  const { phone, store, id } = await linkOne();
  const { link, tx } = store.kept;
  assert.equal((await local('DELETE', `/api/phone/devices/${id}`)).ok, true);
  await assert.rejects(phone.ask('state'), refused('phone_removed'));
  assert.equal(store.kept, null);
  const before = events(game);
  await inject(relay, link, await seal(link, 'up', tx + 10_000, { type: 'ask', id: 'x', do: 'mission', args: { title: 'Ghost' }, at: Date.now() }));
  assert.equal(events(game), before);
});

test('a code works once: the secret opens nothing after the first meeting', async (t) => {
  const { linkOne, aPhone, relay, dir } = await setUp(t);
  const { secret, store, phone } = await linkOne();
  const second = aPhone({ timeoutMs: 800 });
  await assert.rejects(second.phone.pair(secret, 'Second'), refused('phone_bad_code'));
  // The secret is gone from the computer, and the link in use does not come from it.
  assert.ok(!fs.readFileSync(path.join(dir, FILE), 'utf8').includes(secret));
  const old = await derive(toBytes(secret));
  assert.notEqual(store.kept.link.channel, old.channel);
  for (const { url, body } of relay.seen) {
    if (url.includes(old.channel)) continue;
    const way = url.endsWith('/phone') ? 'up' : 'down';
    assert.equal(await unseal(old, way, body), null, 'the secret of the code reads nothing later');
  }
  await phone.ask('state');
});

test('a welcome that is lost is said again, and a relay that refuses does not unlink the phone', async (t) => {
  const { secretOf, aPhone, relay, game } = await setUp(t);
  const { secret } = await secretOf();
  let lost = 0;
  relay.tamper = (text, side) => (side === 'computer' && !lost++ ? [] : [text]);
  const { phone, store } = aPhone({ timeoutMs: 4000 });
  await phone.pair(secret, 'Patient');
  await phone.ask('state');
  assert.ok(lost > 1);
  relay.tamper = null;
  // The relay now answers 403 to everybody: the phone keeps its link, and waits.
  const { link } = store.kept;
  relay.rooms.set(link.channel, { post: () => 403, take: async () => ({ status: 403, messages: [] }), close() {} });
  await assert.rejects(phone.ask('state'), (e) => ['phone_no_relay', 'phone_no_answer'].includes(e.code));
  assert.ok(phone.linked());
  assert.equal(game.company.state.missions.filter((m) => m.from === 'boss').length, 0);
});

test('a phone asks for a fix, or drops a piece', async (t) => {
  const { game, linkOne } = await setUp(t);
  const { phone } = await linkOne();
  const waiting = () => game.company.state.deliveries.find((d) => !d.decision);
  await phone.ask('mission', { title: 'Note' });
  const first = await until(waiting);
  await phone.ask('decide', { delivery: first.id, version: first.version, seal: first.seal, decision: 'fix', note: 'Shorter.' });
  assert.equal(game.company.state.deliveries.find((d) => d.id === first.id).note, 'Shorter.');
  const second = await until(waiting, { label: 'the next version' });
  await phone.ask('decide', { delivery: second.id, version: second.version, seal: second.seal, decision: 'drop' });
  assert.equal(game.company.state.missions.find((m) => m.id === second.missionId).status, 'dropped');
});

test('the secret and the words never reach the relay', async (t) => {
  const { linkOne, relay, game } = await setUp(t);
  const { secret, phone } = await linkOne();
  await phone.ask('mission', { title: 'A very private title' });
  await phone.ask('state');
  const all = JSON.stringify(relay.seen);
  for (const word of [secret, 'A very private title', game.company.state.company.name, 'Test phone']) assert.ok(!all.includes(word), word);
});

test('a code expires, only one waits at a time, and switching off drops it', async (t) => {
  const { secretOf, aPhone, local, dir } = await setUp(t);
  const first = await secretOf();
  const second = await secretOf();
  assert.equal((await local('GET', '/api/phone')).devices.length, 1);
  await assert.rejects(aPhone({ timeoutMs: 600 }).phone.pair(first.secret, 'Late'), refused('phone_bad_code'));
  assert.ok(second.link.startsWith(`${PAGE}#`));
  const file = path.join(dir, FILE);
  assert.ok(JSON.parse(fs.readFileSync(file, 'utf8')).devices[0].expiresAt <= Date.now() + PAIRING_MS);
  await local('PATCH', '/api/phone', { on: false });
  assert.deepEqual((await local('GET', '/api/phone')).devices, []);
});

test('switched off, a linked phone gets no answer', async (t) => {
  const { linkOne, local, game } = await setUp(t);
  const { phone } = await linkOne();
  await local('PATCH', '/api/phone', { on: false });
  const before = events(game);
  await assert.rejects(phone.ask('mission', { title: 'No' }), refused('phone_no_answer'));
  assert.equal(events(game), before);
});

// From now on the disk is full: no file takes a byte more.
function fullDisk(t) {
  const real = fs.writeFileSync;
  fs.writeFileSync = () => { throw Object.assign(new Error('ENOSPC: no space left on device'), { code: 'ENOSPC' }); };
  const empty = () => { fs.writeFileSync = real; };
  cleanup(t, empty);
  return empty;
}

test('a phone taken away, or the link switched off, stays so on a full disk, and the disk is said', async (t) => {
  for (const take of [(remote, id) => remote.remove(id), async (remote) => remote.set({ on: false })]) {
    const dir = tempDir(t);
    const open = () => createRemote({ dir, relay: 'http://127.0.0.1:9', page: PAGE, company: () => null });
    const remote = open();
    remote.set({ on: true });
    const { id } = await remote.add();
    const empty = fullDisk(t);
    await assert.rejects(take(remote, id), refused('disk_full'));
    empty();
    // The game is started again: nothing that was taken back is there again.
    assert.ok(!open().status().devices.some((device) => device.id === id));
  }
});

test('a phone unlinked by hand stops waiting for its computer at once', async (t) => {
  const { linkOne, local } = await setUp(t);
  const { phone } = await linkOne();
  await local('PATCH', '/api/phone', { on: false });
  const waiting = assert.rejects(phone.ask('state'), refused('phone_removed'));
  await new Promise((next) => { setTimeout(next, 100); });
  phone.forget();
  await waiting;
});

test('a relay is https, or this computer', () => {
  for (const url of ['http://relay.example.org', 'ws://127.0.0.1', 'relay']) assert.throws(() => relayAddress(url), url);
  assert.equal(relayAddress('https://relay.example.org/'), 'https://relay.example.org');
  assert.ok(newSecret().length === 43);
});
