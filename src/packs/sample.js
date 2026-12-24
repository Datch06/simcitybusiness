// An example of finished work: front matter, then the piece itself. The simulated team hands it in as its own work.
import { GameError } from '../core/errors.js';
import { isDevice } from '../core/names.js';
import { ID, parseFront } from './role.js';

const REQUIRED = ['id', 'role', 'title', 'brief', 'summary', 'file'];
// A mistake against the brief, for the first version: `wrong` stands where `right` should be.
const MISTAKE = ['flaw', 'right', 'wrong'];
const WORDS = ['title', 'brief', 'summary', 'file', ...MISTAKE];
const LIMITS = { title: 140, brief: 2000, summary: 300, flaw: 300 };

const bad = (file, message) => new GameError('invalid_pack', `${file}: ${message}`);

function check(sample, file) {
  for (const [key, max] of Object.entries(LIMITS)) if (sample[key]?.length > max) throw bad(file, `"${key}" is ${max} characters at most.`);
  if (!/^[a-z0-9][a-z0-9-]{0,48}\.(md|csv)$/.test(sample.file) || isDevice(sample.file)) {
    throw bad(file, '"file" is a plain name ending in .md or .csv, not one Windows keeps for a device.');
  }
  if (!sample.body) throw bad(file, 'the finished piece is empty.');
  const given = MISTAKE.filter((key) => sample[key]);
  if (given.length && given.length < MISTAKE.length) throw bad(file, `a mistake needs ${MISTAKE.join(', ')}.`);
  if (given.length && !sample.body.includes(sample.right)) throw bad(file, '"right" is not in the piece.');
  return sample;
}

export function parseSample(source, file) {
  const { meta, body } = parseFront(source, file, [...REQUIRED, ...MISTAKE]);
  for (const key of REQUIRED) if (!meta[key]) throw bad(file, `"${key}" is missing.`);
  if (!ID.test(meta.id)) throw bad(file, '"id" uses lower case letters, digits and dashes.');
  const { role: roleId, ...rest } = meta;
  return check({ ...rest, roleId, body }, file);
}

// samples/<id>.<language>.md: the same piece in another language. What it leaves out stays in English.
export function parseSampleTranslation(source, file, english) {
  const { meta, body } = parseFront(source, file, WORDS);
  const words = Object.fromEntries(Object.entries({ ...meta, body }).filter(([, value]) => value));
  check({ ...english, ...words }, file);
  return words;
}
