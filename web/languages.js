// The languages of the game: the only list of them. A new one is a line here and its own files of text:
// see docs/LANGUAGES.md. English comes first: it takes over wherever another language says nothing.
// code: what files are named after, and how the system says it ("es-MX" is "es"; "pt-BR" is taken for any "pt").
// name: in its own words.
// english: what the agents are told to write in, with `address` when the game has a way of saying "you".
// spaced: a non-breaking space before French punctuation. hour: how a time is said, when Intl says it otherwise.
export const LANGUAGES = [
  { code: 'en', name: 'English', english: 'English' },
  { code: 'fr', name: 'Français', english: 'French', address: 'Say "tu" to the boss, never "vous".', spaced: true, hour: ['{h} h', '{h} h {m}'] },
  { code: 'es', name: 'Español', english: 'Spanish', address: 'Say "tú" to the boss, never "usted".' },
  { code: 'de', name: 'Deutsch', english: 'German', address: 'Say "du" to the boss, never "Sie".' },
  { code: 'it', name: 'Italiano', english: 'Italian', address: 'Say "tu" to the boss, never "Lei".' },
  { code: 'pt-BR', name: 'Português (Brasil)', english: 'Brazilian Portuguese', address: 'Say "você" to the boss, never "o senhor" or "a senhora".' },
];

export const CODES = LANGUAGES.map((l) => l.code);
// Those that translate: everything but English.
export const TRANSLATIONS = CODES.slice(1);

export const language = (code) => LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];

const first = (tag) => String(tag ?? '').split(/[-_]/)[0].toLowerCase();

// The code of the game for a tag of a system or a browser: "es_ES" is "es", "pt" and "pt-PT" are "pt-BR".
export const findLanguage = (tag) => CODES.find((code) => first(code) === first(tag)) ?? null;

// A language the game does not have is English.
export const languageOfSystem = (tag) => findLanguage(tag) ?? 'en';
