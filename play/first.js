// Runs before anything is drawn: the language of the browser, and a click made before the game is there.
const root = document.documentElement;
if (root.dataset.lang === 'auto') {
  const mine = navigator.language.split(/[-_]/)[0].toLowerCase();
  // "pt-BR" is taken for any "pt", as languageOfSystem does in the game.
  root.lang = root.dataset.langs.split(' ').find((code) => code.split('-')[0] === mine) ?? 'en';
}
addEventListener('click', (event) => { if (event.target.closest?.('#play')) root.dataset.early = ''; });
