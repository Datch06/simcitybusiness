import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { decode } from '../phone/png.js';
import { APP_ID, prepare } from '../phone/prepare.js';
import { CODES } from '../web/languages.js';

test('the iPhone and iPad project is written, with nothing from outside', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phone-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const out = path.join(dir, 'build');
  prepare(['ios'], { out, web: path.join(dir, 'web') });
  const at = (file) => path.join(out, 'ios', file);
  const read = (file) => fs.readFileSync(at(file), 'utf8');

  const project = read('App.xcodeproj/project.pbxproj');
  assert.ok(project.includes(`"PRODUCT_BUNDLE_IDENTIFIER" = "${APP_ID}"`));
  assert.ok(project.includes('"TARGETED_DEVICE_FAMILY" = "1,2"'));
  assert.doesNotMatch(project, /Pods|XCRemoteSwiftPackageReference/);
  // Every file the project names is there. From another drive of Windows the path to a source is a whole one.
  for (const [, file] of project.matchAll(/"path" = "([^"]+)";\n\t+"sourceTree" = "SOURCE_ROOT"/g)) assert.ok(fs.existsSync(path.resolve(at(''), file)), file);

  const info = read('Info.plist');
  for (const code of CODES) assert.ok(info.includes(`<string>${code}</string>`), code);
  assert.doesNotMatch(info, /UsageDescription/);
  assert.match(read('web/index.html'), /class="[^"]*phone-note"/);
  // The launch screen shows the icon on the paper: both are in the catalogue it names.
  assert.match(info, /<key>UILaunchScreen<\/key><dict><key>UIColorName<\/key><string>Paper<\/string><key>UIImageName<\/key><string>Splash<\/string>/);
  for (const set of ['Paper.colorset', 'Splash.imageset']) assert.ok(fs.existsSync(at(`Assets.xcassets/${set}/Contents.json`)), set);
  const icon = fs.readFileSync(at('Assets.xcassets/AppIcon.appiconset/icon.png'));
  assert.equal(decode(icon).width, 1024);
  assert.equal(icon[25], 2, 'no transparency');

  // Only a Mac can read them the way Xcode does.
  if (process.platform === 'darwin') {
    for (const file of ['App.xcodeproj/project.pbxproj', 'Info.plist', 'PrivacyInfo.xcprivacy']) execFileSync('plutil', ['-lint', at(file)]);
  }
});
