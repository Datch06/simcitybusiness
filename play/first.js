// Runs before anything is drawn: the language of the browser, and a click made before the game is there.
const root = document.documentElement;
if (root.dataset.lang === 'auto') root.lang = /^fr\b/i.test(navigator.language) ? 'fr' : 'en';
addEventListener('click', (event) => { if (event.target.closest?.('#play')) root.dataset.early = ''; });
