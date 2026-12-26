// The package of the Microsoft Store: the same program as the installer, with the paper Windows asks for.
// The Store signs it itself. MSIX_IDENTITY_NAME, MSIX_PUBLISHER and MSIX_PUBLISHER_NAME are the three values that
// Partner Center gives under "Product identity". Empty: a stand-in identity, good to try the making, refused by the Store.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { APP_NAME, SLUG, VERSION } from '../src/config.js';
import { CODES } from '../web/languages.js';
import { group, sdkTool } from './sign.js';

export const LOGOS = { 'StoreLogo.png': 50, 'Square44x44Logo.png': 44, 'Square150x150Logo.png': 150 };

export function identity(env) {
  const given = group(env, ['MSIX_IDENTITY_NAME', 'MSIX_PUBLISHER', 'MSIX_PUBLISHER_NAME']);
  return given
    ? { name: given.MSIX_IDENTITY_NAME, publisher: given.MSIX_PUBLISHER, publisherName: given.MSIX_PUBLISHER_NAME, standIn: false }
    : { name: `${SLUG}.trial`, publisher: 'CN=Trial', publisherName: APP_NAME, standIn: true };
}

// The Store wants four numbers, the first above 0 and the last 0, and each version above the one before:
// one is added to the first number of the game, and a 0 to the end. So 0.1.0 starts with 1, and 1.0.0 with 2.
export function storeVersion(version) {
  const [major, minor, patch] = version.split('.').map(Number);
  return `${major + 1}.${minor}.${patch}.0`;
}

const xml = (text) => String(text).replace(/[&<>"']/g, (sign) => `&#${sign.charCodeAt(0)};`);
const SAID = { en: 'en-us', fr: 'fr-fr', es: 'es-es', de: 'de-de', it: 'it-it' };

export function manifest({ name, publisher, publisherName }, arm) {
  const languages = CODES.map((code) => `    <Resource Language="${SAID[code] ?? code.toLowerCase()}" />`).join('\n');
  return `<?xml version="1.0" encoding="utf-8"?>
<Package xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10"
  xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10"
  xmlns:rescap="http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities"
  IgnorableNamespaces="uap rescap">
  <Identity Name="${xml(name)}" Publisher="${xml(publisher)}" Version="${storeVersion(VERSION)}" ProcessorArchitecture="${arm ? 'arm64' : 'x64'}" />
  <Properties>
    <DisplayName>${xml(APP_NAME)}</DisplayName>
    <PublisherDisplayName>${xml(publisherName)}</PublisherDisplayName>
    <Logo>Assets\\StoreLogo.png</Logo>
  </Properties>
  <Dependencies>
    <TargetDeviceFamily Name="Windows.Desktop" MinVersion="10.0.17763.0" MaxVersionTested="10.0.26100.0" />
  </Dependencies>
  <Resources>
${languages}
  </Resources>
  <Applications>
    <Application Id="Game" Executable="${xml(APP_NAME)}.exe" EntryPoint="Windows.FullTrustApplication">
      <uap:VisualElements DisplayName="${xml(APP_NAME)}" Description="${xml(APP_NAME)}" BackgroundColor="transparent"
        Square150x150Logo="Assets\\Square150x150Logo.png" Square44x44Logo="Assets\\Square44x44Logo.png" />
    </Application>
  </Applications>
  <Capabilities>
    <rescap:Capability Name="runFullTrust" />
  </Capabilities>
</Package>
`;
}

// The pictures, made from the icon by Windows itself.
function pictures(icon, assets, run) {
  const quoted = (file) => `'${file.replaceAll("'", "''")}'`;
  const each = Object.entries(LOGOS).map(([name, size]) => `$i = New-Object System.Drawing.Bitmap ${size}, ${size}
    $g = [System.Drawing.Graphics]::FromImage($i); $g.InterpolationMode = 'HighQualityBicubic'; $g.DrawImage($from, 0, 0, ${size}, ${size})
    $i.Save(${quoted(path.join(assets, name))}, [System.Drawing.Imaging.ImageFormat]::Png); $g.Dispose(); $i.Dispose()`);
  run('powershell.exe', ['-NoProfile', '-Command', `$ErrorActionPreference = 'Stop'; Add-Type -AssemblyName System.Drawing
    $from = [System.Drawing.Image]::FromFile(${quoted(icon)})
    ${each.join('\n    ')}
    $from.Dispose()`]);
}

const quiet = (command, args) => execFileSync(command, args, { stdio: ['ignore', 'ignore', 'inherit'] });

// `folder` holds the program with the game inside, and becomes the content of the package.
export function makeMsix(folder, out, { icon, arm, who, env, run = quiet, tool = sdkTool }) {
  const assets = path.join(folder, 'Assets');
  fs.mkdirSync(assets);
  pictures(icon, assets, run);
  fs.writeFileSync(path.join(folder, 'AppxManifest.xml'), manifest(who, arm));
  const made = `${out}.msix`;
  run(tool('makeappx.exe', env), ['pack', '/o', '/d', folder, '/p', made]);
  return made;
}
