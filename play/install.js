// The demo as an application of a phone or a tablet: kept for when there is no network, one honest sentence about what
// a phone can do, and an invitation to install it, shown until it is refused. Only the page has this, never the
// installed game.
const REFUSED = 'install-invitation-refused';
// Where the Android application of phone/ serves these files from.
const APP_HOST = 'appassets.androidplatform.net';
// Browsers inside other applications, and other browsers of the iPhone: the two gestures below are those of Safari.
const NOT_SAFARI = /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|FBAN|FBAV|Instagram|Line\/|MicroMessenger|LinkedInApp|Snapchat/;

// -> { system: 'ios'|'android'|null, safari, installed, packaged }
export function whereAmI({ userAgent = '', maxTouchPoints = 0, standalone = false }, { protocol, hostname }, inWindow = false) {
  const packaged = hostname === APP_HOST || !/^(https?|file):$/.test(protocol);
  // An iPad says it is a Mac, with fingers.
  const ios = /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
  return {
    system: ios ? 'ios' : /Android/.test(userAgent) ? 'android' : null,
    safari: ios && /Safari\//.test(userAgent) && !NOT_SAFARI.test(userAgent),
    installed: packaged || standalone === true || inWindow,
    packaged,
  };
}

function refused() {
  try {
    return localStorage.getItem(REFUSED) !== null;
  } catch {
    // Nothing can be remembered: better never ask than ask every time.
    return true;
  }
}

export function setUpPhone() {
  const box = document.getElementById('phone');
  const invite = document.getElementById('invite');
  const here = whereAmI(navigator, location, matchMedia('(display-mode: standalone)').matches);

  // The application holds its files already. A visitor who saves data is not sent the whole game in advance.
  if (!here.packaged && navigator.serviceWorker && (here.installed || !navigator.connection?.saveData)) {
    const register = () => navigator.serviceWorker.register(new URL('../../sw.js', import.meta.url)).catch((error) => console.warn(error));
    if (document.readyState === 'complete') register();
    else addEventListener('load', register, { once: true });
  }

  if (!here.system && !here.packaged) return;
  box.hidden = false;
  if (here.installed || refused()) return;

  // which: the part of the invitation that fits this browser.
  const offer = (which) => {
    for (const part of invite.querySelectorAll('[data-phone]')) part.hidden = part.dataset.phone !== which;
    invite.hidden = false;
  };
  const stop = () => {
    invite.hidden = true;
    try {
      localStorage.setItem(REFUSED, '1');
    } catch { /* it was said for this visit */ }
  };
  document.getElementById('invite-no').addEventListener('click', stop);
  addEventListener('appinstalled', stop);

  if (here.system === 'ios') offer(here.safari ? 'ios' : 'other');
  else {
    // Android says when the page can be installed, and gives its own button.
    let asked = null;
    addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      asked = event;
      if (!refused()) offer('android');
    });
    document.getElementById('invite-yes').addEventListener('click', async () => {
      invite.hidden = true;
      const event = asked;
      asked = null;
      await event?.prompt();
      if ((await event?.userChoice)?.outcome === 'dismissed') stop();
    });
  }
}
