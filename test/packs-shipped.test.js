import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkPack } from '../src/packs/install.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'packs');

for (const name of fs.readdirSync(root).filter((n) => fs.statSync(path.join(root, n)).isDirectory())) {
  test(`shipped pack "${name}" is clean and complete`, () => {
    const report = checkPack(path.join(root, name));
    assert.deepEqual(report.findings.filter((f) => f.level === 'block'), []);
    assert.equal(report.ok, true);
    assert.equal(report.manifest.id, name);
    const ids = report.roles.map((r) => r.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const round of report.manifest.rounds ?? []) assert.ok(ids.includes(round.roleId));
  });
}
