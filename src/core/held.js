// Windows refuses, for a moment, to rename or delete what another program holds or is deleting: an antivirus,
// an indexer, a copy in the cloud. A real refusal is still one a moment later.
import fs from 'node:fs';

const HELD = ['EPERM', 'EACCES', 'EBUSY'];

export function patiently(action, codes = HELD) {
  for (let left = 50; ; left -= 1) {
    try {
      return action();
    } catch (error) {
      if (!codes.includes(error.code) || left === 0) throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10);
    }
  }
}

export const rename = (from, to) => patiently(() => fs.renameSync(from, to));

// ENOTEMPTY: what was just deleted inside a folder can still be there.
export const remove = (target) =>
  patiently(() => fs.rmSync(target, { recursive: true, force: true }), [...HELD, 'ENOTEMPTY']);

// For what was only passing through: left behind, it does no harm, and it must not hide how the work ended.
export function discard(target) {
  try {
    remove(target);
  } catch { /* stays there */ }
}
