// The conversation of a mission, saved in the data folder after every exchange: a step cut by a crash or by
// a lost network goes on from there instead of being paid twice. The event journal only keeps { sid, turn }.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { rename } from '../../core/held.js';

const fileOf = (dataDir, missionId) => path.join(dataDir, 'sessions', `${missionId.replace(/[^\w-]/g, '_')}.json`);

// A file left behind by another game in the same folder must not be taken for ours.
const ownerOf = (mission) => `${mission.id}@${mission.createdAt}`;

export const newSession = (mission, fields) => ({
  sid: crypto.randomUUID(), turn: 0, owner: ownerOf(mission),
  live: false, // true while a step is under way: its input is already part of the conversation
  pending: null, // the tool call that waits for the boss, with the results that go with it
  ready: null, // a delivery the chief has not read yet
  asked: 0, sentBack: null, searches: 0,
  seen: '', // what the web searches brought
  said: '', // what the boss replied
  gave: '', // what the files given with the mission said, as they were
  read: [], // the files read in folders the boss opened
  fromFolder: {}, // tool call -> the folder its result came from
  warned: false, tokens: null, ...fields,
});

export function loadSession(dataDir, mission, ref) {
  try {
    const session = JSON.parse(fs.readFileSync(fileOf(dataDir, mission.id), 'utf8'));
    if (session.owner && session.owner !== ownerOf(mission)) return null;
    // Without a reference, only a first step that was cut can be there.
    const ours = ref ? session.sid === ref.sid && session.turn === ref.turn : session.owner && session.turn === 0 && session.live;
    return ours ? { ...newSession(mission, {}), ...session } : null;
  } catch {
    return null;
  }
}

function store(dataDir, missionId, session) {
  const file = fileOf(dataDir, missionId);
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(session), { mode: 0o600 });
  rename(`${file}.tmp`, file);
}

// In the middle of a step.
export function checkpoint(dataDir, missionId, session) {
  session.live = true;
  store(dataDir, missionId, session);
}

// At the end of a step: the reference goes to the journal.
export function saveSession(dataDir, missionId, session) {
  session.turn += 1;
  session.live = false;
  store(dataDir, missionId, session);
  return { sid: session.sid, turn: session.turn };
}
