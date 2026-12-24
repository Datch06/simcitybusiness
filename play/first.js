// Runs before anything is drawn: the language of the browser, and a click made before the game is there.
const root = document.documentElement;
if (root.dataset.lang === 'auto') {
  const mine = navigator.language.split(/[-_]/)[0].toLowerCase();
  root.lang = root.dataset.langs.split(' ').includes(mine) ? mine : 'en';
}
addEventListener('click', (event) => { if (event.target.closest?.('#play')) root.dataset.early = ''; });
