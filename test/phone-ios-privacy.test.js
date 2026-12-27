// Apple refuses an application that uses a "required reason" API without saying why. Each one the Swift files call is
// declared, and nothing is declared that they do not call.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { privacy } from '../phone/ios/project.js';

const dir = fileURLToPath(new URL('../phone/ios/App/', import.meta.url));
const swift = fs.readdirSync(dir).map((name) => fs.readFileSync(`${dir}${name}`, 'utf8')).join('\n').replace(/\/\/.*$/gm, '');

// Apple's lists, read on 2026-12-27:
// https://developer.apple.com/documentation/bundleresources/app-privacy-configuration/nsprivacyaccessedapitypes/nsprivacyaccessedapitype
const USES = {
  UserDefaults: /\b(UserDefaults|AppStorage)\b/,
  FileTimestamp: /creationDate|modificationDate|fileModificationDate|contentModificationDateKey|creationDateKey|getattrlist|\b(f|l)?stat(at)?\(/,
  SystemBootTime: /systemUptime|mach_absolute_time/,
  DiskSpace: /volumeAvailableCapacity|volumeTotalCapacity|systemFreeSize|systemSize|statv?fs/,
  ActiveKeyboards: /activeInputModes/,
};

test('the privacy file declares the APIs the application calls, and why', () => {
  const declared = [...privacy().matchAll(/NSPrivacyAccessedAPICategory(\w+)/g)].map((m) => m[1]);
  assert.deepEqual(declared, Object.keys(USES).filter((name) => USES[name].test(swift)));
  assert.match(privacy(), /<string>CA92\.1<\/string>/);
});
