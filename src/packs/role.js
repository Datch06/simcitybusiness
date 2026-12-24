import { GameError } from '../core/errors.js';

export const TOOLS = ['read', 'write', 'web'];
const FIELDS = ['id', 'title', 'room', 'description', 'tools'];
// The first name of whoever comes with the pack.
const OPTIONAL = ['person'];
export const ID = /^[a-z0-9][a-z0-9-]{1,48}$/;
const ROOMS = ['office', 'reception', 'meeting', 'lounge'];

const bad = (file, message) => new GameError('invalid_pack', `${file}: ${message}`);

// The team is sent to the page at every event: what describes a role stays short.
const SIZES = { title: 60, description: 300, person: 40 };
function checkSizes(meta, file) {
  for (const [key, max] of Object.entries(SIZES)) if (meta[key]?.length > max) throw bad(file, `"${key}" is ${max} characters at most.`);
}

// Front matter between two "---" lines, one "key: value" per line, then the instructions.
export function parseFront(source, file, fields) {
  const match = /^\ufeff?---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(source);
  if (!match) throw bad(file, 'it starts with a front matter between two "---" lines.');
  const meta = {};
  for (const line of match[1].split(/\r?\n/).filter((l) => l.trim())) {
    const at = line.indexOf(':');
    const key = line.slice(0, at).trim();
    if (at < 0 || !fields.includes(key)) throw bad(file, `unknown front matter line "${line}". Known: ${fields.join(', ')}.`);
    meta[key] = line.slice(at + 1).trim();
  }
  return { meta, body: match[2].trim() };
}

// roles/<id>.<language>.md: the title, the description and the instructions in another language.
export function parseTranslation(source, file) {
  const { meta, body } = parseFront(source, file, ['title', 'description']);
  checkSizes(meta, file);
  return Object.fromEntries(Object.entries({ ...meta, instructions: body }).filter(([, value]) => value));
}

export function parseRole(source, file) {
  const { meta, body: instructions } = parseFront(source, file, [...FIELDS, ...OPTIONAL]);
  for (const key of FIELDS) if (!meta[key]) throw bad(file, `"${key}" is missing.`);
  if (!ID.test(meta.id)) throw bad(file, '"id" uses lower case letters, digits and dashes.');
  if (!ROOMS.includes(meta.room)) throw bad(file, `"room" is one of ${ROOMS.join(', ')}.`);
  const tools = meta.tools.replace(/^\[|\]$/g, '').split(',').map((t) => t.trim()).filter(Boolean);
  if (tools.some((t) => !TOOLS.includes(t))) throw bad(file, `"tools" only holds ${TOOLS.join(', ')}.`);
  checkSizes(meta, file);
  if (!instructions) throw bad(file, 'the instructions are empty.');
  return { id: meta.id, title: meta.title, room: meta.room, description: meta.description, tools, instructions, ...(meta.person && { person: meta.person }) };
}
