// The basic know-how that comes with the game: one short sheet per kind of job (skills/). A sheet is text for the
// AI to read, like the notes of a trade. It never gives a tool, a folder, a right or more budget.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { scanPack } from './packs/scan.js';
import { CODES, language } from '../web/languages.js';

// The most a sheet may add to what is sent to the AI, in characters, as it is written in the message.
export const SKILL_LIMIT = 1600;
// The languages a sheet is written in. The others get the English one.
export const SHEET_LANGUAGES = ['en', 'fr'];
const ROOT = fileURLToPath(new URL('../skills/', import.meta.url));
const INDEX = 'skills.json';

const sheetFile = (id, code) => (code === 'en' ? `${id}.md` : `${id}.${code}.md`);

// The same safety check as a pack. A sheet that does not pass it, or is too long, is left out.
// skills.json lists the sheets, <code>.json what each is called and the words that call for it, in each language.
// -> [{ id, trades, text: { en, fr }, words: { en: { title, about, cues } } }], the most precise kind of job first
export function loadSkills(root = ROOT) {
  if (!fs.existsSync(root)) return [];
  const refused = new Set(scanPack(root).findings.filter((f) => f.level === 'block').map((f) => f.file));
  if (refused.has('.')) return [];
  const read = (file) => (refused.has(file) || !fs.existsSync(path.join(root, file)) ? null
    : fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n').trim());
  const sheet = (file) => {
    const text = read(file);
    return text && JSON.stringify(text).length <= SKILL_LIMIT ? text : null;
  };
  const words = CODES.map((code) => [code, JSON.parse(read(`${code}.json`) ?? '{}')]);
  return JSON.parse(read(INDEX) ?? '[]').flatMap(({ id, trades }) => {
    const text = Object.fromEntries(SHEET_LANGUAGES.map((code) => [code, sheet(sheetFile(id, code))]));
    const named = Object.fromEntries(words.filter(([, table]) => table[id]).map(([code, table]) => [code, table[id]]));
    return text.en && named.en ? [{ id, trades, text, words: named }] : [];
  });
}

const wordsOf = (value) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').match(/[\p{L}\p{N}]+/gu) ?? [];

// A cue is a few words that follow one another, with two others between them at most: "write message" is found
// in "write a short message". A word ending in "*" may go on: "translat*".
const fits = (word, wanted) => (wanted.endsWith('*') ? word.startsWith(wanted.slice(0, -1)) : word === wanted);
function says(words, cue) {
  const [first, ...rest] = cue.split(' ');
  const follows = (from, left) => !left.length || words.slice(from + 1, from + 4)
    .some((word, i) => fits(word, left[0]) && follows(from + 1 + i, left.slice(1)));
  return words.some((word, i) => fits(word, first) && follows(i, rest));
}

// The one sheet of use to a job, or null. The title says what the job is: the details are read only when it does
// not. A sheet that was turned off is not replaced by another one.
// -> { id, text } or null
export function sheetFor({ title = '', brief = '' }, locale = 'en', off = [], skills = loadSkills()) {
  const { code } = language(locale);
  // In the language of the company, and in English.
  const cues = (skill) => [...new Set(['en', code])].flatMap((each) => skill.words[each]?.cues ?? []);
  for (const part of [title, brief]) {
    const words = wordsOf(part);
    const found = skills.find((skill) => cues(skill).some((cue) => says(words, cue)));
    if (found) return off.includes(found.id) ? null : { id: found.id, text: found.text[code] ?? found.text.en };
  }
  return null;
}

// For the office book. The whole team knows every sheet: `closest` names those whose own trade it is. The role
// of a pack is not one of those, whatever its id.
export function skillList({ state }) {
  const { code } = language(state.company?.locale ?? 'en');
  return loadSkills().map(({ id, trades, words }) => {
    const { title, about } = words[code] ?? words.en;
    return {
      id, title, about, enabled: !state.settings.skillsOff.includes(id),
      closest: state.employees.filter((e) => !e.packId && trades.includes(e.roleId)).map((e) => e.name),
    };
  });
}
