// Signs what scripts/desktop.js makes, when the variables that say with what are there. All empty: nothing happens.
// Mac: MAC_SIGN_IDENTITY, a "Developer ID Application" certificate. On a machine that does not hold it,
// MAC_CERTIFICATE_P12 (base64) and MAC_CERTIFICATE_PASSWORD. To have Apple notarise it: MAC_NOTARY_KEY (the text of
// the .p8 file of App Store Connect), MAC_NOTARY_KEY_ID and MAC_NOTARY_ISSUER.
// Windows, with Azure Artifact Signing: AZURE_SIGN_ENDPOINT, AZURE_SIGN_ACCOUNT, AZURE_SIGN_PROFILE and
// AZURE_SIGN_DLIB (the path of Azure.CodeSigning.Dlib.dll). The library reads AZURE_TENANT_ID, AZURE_CLIENT_ID and
// AZURE_CLIENT_SECRET itself. No value of a variable is ever written on the screen.
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ENTITLEMENTS = fileURLToPath(new URL('../desktop/entitlements.mac.plist', import.meta.url));
const TIMESTAMPS = 'http://timestamp.acs.microsoft.com';

// A failure names the tool and its first word, never what it was given: passwords travel there.
function quietly(command, args, { capture = false } = {}) {
  try {
    return execFileSync(command, args, { stdio: ['ignore', capture ? 'pipe' : 'ignore', 'inherit'], encoding: 'utf8' });
  } catch {
    throw new Error(`${path.basename(command)} ${args[0]} failed.`);
  }
}

// The variables of a group go together: all of them, or none. -> their values, or null.
export function group(env, names) {
  const empty = names.filter((name) => !env[name]);
  if (empty.length === names.length) return null;
  if (empty.length) throw new Error(`Missing: ${empty.join(', ')}. Give all of ${names.join(', ')}, or none.`);
  return Object.fromEntries(names.map((name) => [name, env[name]]));
}

export function macSigning(env) {
  const certificate = group(env, ['MAC_CERTIFICATE_P12', 'MAC_CERTIFICATE_PASSWORD']);
  const notary = group(env, ['MAC_NOTARY_KEY', 'MAC_NOTARY_KEY_ID', 'MAC_NOTARY_ISSUER']);
  const identity = env.MAC_SIGN_IDENTITY;
  if (!identity) {
    if (certificate || notary) throw new Error('Missing: MAC_SIGN_IDENTITY. Nothing can be signed without it.');
    return null;
  }
  return { identity, certificate, notary };
}

export function windowsSigning(env) {
  return group(env, ['AZURE_SIGN_ENDPOINT', 'AZURE_SIGN_ACCOUNT', 'AZURE_SIGN_PROFILE', 'AZURE_SIGN_DLIB']);
}

const MACH_O = new Set(['feedface', 'feedfacf', 'cefaedfe', 'cffaedfe', 'cafebabe', 'bebafeca']);
function isProgram(file) {
  const head = Buffer.alloc(4);
  const opened = fs.openSync(file, 'r');
  try {
    return fs.readSync(opened, head, 0, 4, 0) === 4 && MACH_O.has(head.toString('hex'));
  } finally {
    fs.closeSync(opened);
  }
}

// The program a bundle starts with is signed with its bundle.
function startsItsBundle(file) {
  const parts = file.split(path.sep);
  if (parts.at(-2) === 'MacOS' && parts.at(-3) === 'Contents') return true;
  return parts.at(-3) === 'Versions' && parts.at(-4) === `${parts.at(-1)}.framework`;
}

// Everything to sign in a program of the Mac, the innermost first, as Apple asks. Links are not followed.
export function toSign(bundle) {
  const found = [bundle];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (/\.(app|framework)$/.test(entry.name)) found.push(full);
        walk(full);
      } else if (entry.isFile() && !startsItsBundle(full) && isProgram(full)) found.push(full);
    }
  };
  walk(bundle);
  const depth = (file) => file.split(path.sep).length;
  return found.sort((a, b) => depth(b) - depth(a) || a.localeCompare(b));
}

// The certificate of the variables, in a keychain made for this time only. -> { keychain, close() }
function openKeychain({ certificate }, work, run) {
  if (!certificate) return { keychain: null, close() {} };
  const keychain = path.join(work, 'signing.keychain-db');
  const password = crypto.randomBytes(24).toString('hex');
  const p12 = path.join(work, 'certificate.p12');
  const before = run('security', ['list-keychains', '-d', 'user'], { capture: true }).split('\n')
    .map((line) => line.trim().replace(/^"|"$/g, '')).filter(Boolean);
  const close = () => {
    run('security', ['list-keychains', '-d', 'user', '-s', ...before]);
    run('security', ['delete-keychain', keychain]);
  };
  run('security', ['create-keychain', '-p', password, keychain]);
  try {
    run('security', ['set-keychain-settings', '-lut', '3600', keychain]);
    run('security', ['unlock-keychain', '-p', password, keychain]);
    fs.writeFileSync(p12, Buffer.from(certificate.MAC_CERTIFICATE_P12, 'base64'), { mode: 0o600 });
    run('security', ['import', p12, '-k', keychain, '-P', certificate.MAC_CERTIFICATE_PASSWORD, '-T', '/usr/bin/codesign']);
    run('security', ['set-key-partition-list', '-S', 'apple-tool:,apple:,codesign:', '-s', '-k', password, keychain]);
    run('security', ['list-keychains', '-d', 'user', '-s', keychain, ...before]);
  } catch (error) {
    close();
    throw error;
  } finally {
    fs.rmSync(p12, { force: true });
  }
  return { keychain, close };
}

// The program first, then the disk image that carries it; then Apple, when asked.
export function signMac(settings, bundle, work, makeImage, run = quietly) {
  const { keychain, close } = openKeychain(settings, work, run);
  try {
    const sign = (target, ...more) => run('codesign', ['--force', '--timestamp', '--sign', settings.identity,
      ...(keychain ? ['--keychain', keychain] : []), ...more, target]);
    // Hardened, and with the one right only for what runs JavaScript: the program and its helpers.
    for (const target of toSign(bundle)) {
      sign(target, '--options', 'runtime', ...(target.endsWith('.app') ? ['--entitlements', ENTITLEMENTS] : []));
    }
    run('codesign', ['--verify', '--deep', '--strict', bundle]);
    const image = makeImage();
    sign(image);
    if (settings.notary) notarise(settings.notary, image, work, run);
    return image;
  } finally {
    close();
  }
}

function notarise(notary, image, work, run) {
  const key = path.join(work, 'notary.p8');
  fs.writeFileSync(key, notary.MAC_NOTARY_KEY, { mode: 0o600 });
  try {
    const answer = run('xcrun', ['notarytool', 'submit', image, '--key', key, '--key-id', notary.MAC_NOTARY_KEY_ID,
      '--issuer', notary.MAC_NOTARY_ISSUER, '--wait', '--output-format', 'json'], { capture: true });
    // The answer is read, not only the end of the command: a refusal is an answer too.
    const { status, id } = JSON.parse(answer);
    if (status !== 'Accepted') throw new Error(`Apple did not notarise the program: ${status}. Why: xcrun notarytool log ${id}`);
  } finally {
    fs.rmSync(key, { force: true });
  }
  run('xcrun', ['stapler', 'staple', image]);
}

const signtoolArguments = (settings, work) => {
  const about = path.join(work, 'signing.json');
  fs.writeFileSync(about, JSON.stringify({
    Endpoint: settings.AZURE_SIGN_ENDPOINT, CodeSigningAccountName: settings.AZURE_SIGN_ACCOUNT, CertificateProfileName: settings.AZURE_SIGN_PROFILE,
  }));
  return ['sign', '/fd', 'SHA256', '/tr', TIMESTAMPS, '/td', 'SHA256', '/dlib', settings.AZURE_SIGN_DLIB, '/dmdf', about];
};

export const signWindows = (settings, signtool, file, work, run = quietly) => run(signtool, [...signtoolArguments(settings, work), file]);

// For Inno Setup, which signs the installer and what removes the game: $q is its quote, $f the file.
export const innoSignTool = (settings, signtool, work) => [signtool, ...signtoolArguments(settings, work)]
  .map((part) => (/^\/\w+$/.test(part) || !/[\s\\/:]/.test(part) ? part : `$q${part}$q`)).join(' ') + ' $f';

// A tool of the Windows SDK, of the newest version that is there.
export function sdkTool(name, env = process.env) {
  const bin = path.join(env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)', 'Windows Kits', '10', 'bin');
  const versions = fs.existsSync(bin) ? fs.readdirSync(bin).filter((v) => /^10\./.test(v)).sort((a, b) => b.localeCompare(a, 'en', { numeric: true })) : [];
  const found = versions.map((version) => path.join(bin, version, 'x64', name)).find((file) => fs.existsSync(file));
  if (!found) throw new Error(`${name} of the Windows SDK was not found.`);
  return found;
}
