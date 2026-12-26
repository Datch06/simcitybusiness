// The first screen of the application, only when a relay is written: link a computer, or try the demonstration.
import { languageOfSystem } from './remote/web/languages.js';

const words = await (await fetch('words.json')).json();
const code = languageOfSystem(navigator.language);
document.documentElement.lang = code;
for (const part of document.querySelectorAll('[data-say]')) part.textContent = (words[code] ?? words.en)[part.dataset.say];
