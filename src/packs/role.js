import { GameError } from '../core/errors.js';

export const TOOLS = ['read', 'write', 'web'];
const FIELDS = ['id', 'title', 'room', 'description', 'tools'];
export const ID = /^[a-z0-9][a-z0-9-]{1,48}$/;
const ROOMS = ['office', 'reception', 'meeting', 'lounge'];

const bad = (file, message) => new GameError('invalid_pack', `${file}: ${message}`);

// Front matter between two "---" lines, one "key: value" per line, then the instructions.
export function parseRole(source, file) {
  const match = /^\ufeff?---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(source);
  if (!match) throw bad(file, 'a role starts with a front matter between two "---" lines.');
  const meta = {};
  for (const line of match[1].split(/\r?\n/).filter((l) => l.trim())) {
    const at = line.indexOf(':');
    const key = line.slice(0, at).trim();
    if (at < 0 || !FIELDS.includes(key)) throw bad(file, `unknown front matter line "${line}". Known: ${FIELDS.join(', ')}.`);
    meta[key] = line.slice(at + 1).trim();
  }
  for (const key of FIELDS) if (!meta[key]) throw bad(file, `"${key}" is missing.`);
  if (!ID.test(meta.id)) throw bad(file, '"id" uses lower case letters, digits and dashes.');
  if (!ROOMS.includes(meta.room)) throw bad(file, `"room" is one of ${ROOMS.join(', ')}.`);
  const tools = meta.tools.replace(/^\[|\]$/g, '').split(',').map((t) => t.trim()).filter(Boolean);
  if (tools.some((t) => !TOOLS.includes(t))) throw bad(file, `"tools" only holds ${TOOLS.join(', ')}.`);
  const instructions = match[2].trim();
  if (!instructions) throw bad(file, 'the instructions are empty.');
  return { id: meta.id, title: meta.title, room: meta.room, description: meta.description, tools, instructions };
}
