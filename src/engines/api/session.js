// The conversation of a mission, saved in the data folder. The event journal only keeps { sid, turn }.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const fileOf = (dataDir, missionId) => path.join(dataDir, 'sessions', `${missionId.replace(/[^\w-]/g, '_')}.json`);

export const newSession = (fields) => ({ sid: crypto.randomUUID(), turn: 0, pending: null, searches: 0, tokens: null, ...fields });

export function loadSession(dataDir, missionId, ref) {
  try {
    const session = JSON.parse(fs.readFileSync(fileOf(dataDir, missionId), 'utf8'));
    return session.sid === ref.sid && session.turn === ref.turn ? session : null;
  } catch {
    return null;
  }
}

export function saveSession(dataDir, missionId, session) {
  const file = fileOf(dataDir, missionId);
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  session.turn += 1;
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(session), { mode: 0o600 });
  fs.renameSync(`${file}.tmp`, file);
  return { sid: session.sid, turn: session.turn };
}
