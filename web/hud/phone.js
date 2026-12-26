// "Link my phone", in the settings of the installed game: the switch, the code to scan, the phones and "Remove".
// Its texts: web/i18n/phone/. The link itself is src/remote/, on the computer.
import { api } from './api.js';
import { h, s } from './dom.js';
import { refusal } from './forms.js';
import { addTexts, locale, t } from './i18n.js';
import { qrCode } from './qr.js';

const LOOK_MS = 2000;

export function drawCode(text, name) {
  const rows = qrCode(text);
  const size = rows.length + 8;
  const path = rows.map((row, y) => row.map((dark, x) => (dark ? `M${x + 4} ${y + 4}h1v1h-1z` : '')).join('')).join('');
  // Always dark on white, whatever the colours of the page: cameras expect it.
  return s('svg', { class: 'qr', viewBox: `0 0 ${size} ${size}`, role: 'img', 'aria-label': name, 'shape-rendering': 'crispEdges' },
    s('rect', { width: size, height: size, fill: '#fff' }), s('path', { d: path, fill: '#000' }));
}

export function createPhoneBox(redraw) {
  let status = null;
  let shown = null; // { id, link, app }: the code on screen
  let forApp = false; // the code that opens the application, not the browser
  let error = null;
  let asked = false;
  let timer = null;
  let version = 0;
  const changed = () => {
    version += 1;
    redraw();
  };

  async function load() {
    asked = true;
    try {
      await addTexts('phone');
      const next = await api('GET', '/api/phone');
      const same = JSON.stringify(next) === JSON.stringify(status);
      status = next;
      // Used or expired: the code leaves the screen.
      if (shown && !status.devices.some((d) => d.id === shown.id && !d.linked)) shown = null;
      if (!same) changed();
    } catch {
      asked = false;
    }
  }

  // While a code waits for its phone, the computer is asked again and again.
  function watch() {
    clearTimeout(timer);
    timer = shown && setTimeout(async () => {
      await load();
      watch();
    }, LOOK_MS);
    timer?.unref?.();
  }

  async function write(method, path, body) {
    error = null;
    try {
      return await api(method, path, body);
    } catch (failure) {
      error = failure.code;
      return null;
    } finally {
      await load();
      changed();
    }
  }

  const when = (ms) => new Intl.DateTimeFormat(locale(), { dateStyle: 'short', timeStyle: 'short' }).format(ms);

  const row = (device) => {
    const name = device.name || t('phone.device');
    return h('li', { class: 'row' },
      h('span', {}, h('b', { text: name }), ' ', h('small', { class: 'muted', text: device.linked ? t('phone.linked') : t('phone.waiting') }),
        device.seenAt && h('small', { class: 'muted', text: ` · ${t('phone.seen', { when: when(device.seenAt) })}` })),
      h('button', {
        type: 'button', class: 'drop', 'data-f': `phone-remove-${device.id}`, 'aria-label': t('phone.removeNamed', { name }), text: t('phone.remove'),
        onclick: async () => {
          if (shown?.id === device.id) shown = null;
          await write('DELETE', `/api/phone/devices/${device.id}`);
        },
      }));
  };

  return {
    version: () => version,
    // Left: the code does not stay on the screen, and nothing goes on asking.
    reset() {
      shown = null;
      error = null;
      asked = false;
      clearTimeout(timer);
    },
    draw() {
      if (!asked) load();
      if (!status) return null;
      return h('div', { class: 'phonebox' },
        h('h3', { text: t('phone.title') }),
        h('div', { class: 'box' },
          h('p', { class: 'muted', text: t('phone.about') }),
          h('label', { class: 'check' },
            h('input', {
              type: 'checkbox', 'data-f': 'phone-on', checked: status.on,
              onchange: async (event) => {
                shown = null;
                await write('PATCH', '/api/phone', { on: event.target.checked });
              },
            }),
            h('span', {}, h('b', { text: t('phone.on') }))),
          status.on && h('button', {
            type: 'button', class: 'soft', 'data-f': 'phone-add', text: t('phone.add'),
            onclick: async () => {
              const made = await write('POST', '/api/phone/devices');
              if (!made) return;
              shown = made;
              watch();
              changed();
            },
          }),
          shown && [shown.app && h('label', { class: 'check' },
            h('input', { type: 'checkbox', 'data-f': 'phone-app', checked: forApp, onchange: (event) => { forApp = event.target.checked; changed(); } }),
            h('span', { text: t('phone.forApp') })),
            h('p', { text: t(forApp ? 'phone.scanApp' : 'phone.scan') }), drawCode(forApp ? shown.app : shown.link, t('phone.qrName')),
            h('p', { class: 'muted', text: t(forApp ? 'phone.addressApp' : 'phone.address') }), h('code', { class: 'phonelink', text: forApp ? shown.app : shown.link })],
          error && h('p', { class: 'warning', text: error === 'phone_full' ? t('phone.err.phone_full') : refusal(error) }),
          h('h4', { text: t('phone.devices') }),
          status.devices.length ? h('ul', { class: 'phones' }, status.devices.map(row)) : h('p', { class: 'muted', text: t('phone.none') })));
    },
  };
}
