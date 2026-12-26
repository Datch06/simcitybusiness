// What the model may call. https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
import { collectFiles } from '../../core/delivery.js';
import { diskReason } from '../../core/disk.js';
import { ApiError } from './client.js';
import { listFiles, readText, ToolError, writeText } from './files.js';
import { FOLDER_TOOLS } from './opened.js';

const schema = (properties, required) => ({ type: 'object', properties, required, additionalProperties: false });
const string = (description) => ({ type: 'string', description });

const CLIENT_TOOLS = [
  { name: 'list_files', description: 'List the files of your mission folder.', input_schema: schema({}, []) },
  { name: 'read_file', description: 'Read a text file of your mission folder.',
    input_schema: schema({ path: string('Relative path, for example "notes.md".') }, ['path']) },
  { name: 'write_file', description: 'Create or replace a text file in your mission folder.',
    input_schema: schema({ path: string('Relative path.'), content: string('The whole file.') }, ['path', 'content']) },
  { name: 'ask_boss', description: 'Ask the boss your one question and stop until it is answered. Only for what you cannot decide yourself.',
    input_schema: schema({
      text: string('The question, understandable on its own.'),
      options: { type: 'array', items: { type: 'string' }, description: 'Up to four possible answers.' },
      suggestion: string('The answer you would choose.'),
    }, ['text']) },
  { name: 'deliver', description: 'Hand in the finished work. The files of your folder are what gets delivered.',
    input_schema: schema({
      title: string('Short title.'),
      summary: string('What the boss is getting, in one to three sentences.'),
      to_check: { type: 'array', items: { type: 'string' },
        description: 'One short sentence per point: what you could not verify, what you assumed, what is left to fill in. Empty if there is nothing.' },
    }, ['title', 'summary', 'to_check']) },
];

const WEB_SEARCH = { name: 'web_search', description: 'Search the web. A mission has very few searches.',
  input_schema: schema({ query: string('What to look for.') }, ['query']) };

// A job that may read folders of the computer never searches the web: nothing it read can leave in a query.
export const toolsFor = (role, mission) => {
  if (mission?.folders) return [...CLIENT_TOOLS, ...FOLDER_TOOLS];
  return role?.tools?.includes('web') ? [...CLIENT_TOOLS, WEB_SEARCH] : CLIENT_TOOLS;
};

const clip = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

const RUN = {
  list_files: (dir) => JSON.stringify(listFiles(dir)),
  read_file: (dir, input) => readText(dir, input.path),
  write_file: (dir, input) => `Written: ${writeText(dir, input.path, input.content)} bytes.`,
};

// Turns ask_boss or deliver into the result of the step, or explains why it cannot.
function ending(dir, { name, input }, asked, attached) {
  if (name === 'ask_boss') {
    if (asked) throw new ToolError('You have already asked your one question. Decide yourself, and say in "to_check" what you assumed.');
    const text = clip(input.text, 2000);
    if (!text) throw new ToolError('"text" is required.');
    const options = (Array.isArray(input.options) ? input.options : []).map((o) => clip(o, 200)).filter(Boolean).slice(0, 4);
    return { kind: 'question', text, options, suggestion: clip(input.suggestion, 200) || null };
  }
  const title = clip(input.title, 140);
  if (!title) throw new ToolError('"title" is required.');
  let files;
  try {
    files = collectFiles(dir, attached);
  } catch {
    throw new ToolError('The folder is too big to deliver: at most 50 files of 5 MB each.');
  }
  if (!files.length) throw new ToolError('There is no work of yours to hand in: write it to a file first.');
  const checks = (Array.isArray(input.to_check) ? input.to_check : []).map((c) => clip(c, 300)).filter(Boolean).slice(0, 8);
  return { kind: 'delivery', title, summary: clip(input.summary, 2000), checks };
}

// Runs every call of one answer. -> { results, end: null | { id, outcome } }
export async function runTools(dir, calls, onCall, { search = null, asked = 0, attached, opened = null } = {}) {
  const results = [];
  let end = null;
  // Files first, so that a delivery made in the same answer sees them.
  const ordered = [...calls].sort((a, b) => Number(!RUN[a.name]) - Number(!RUN[b.name]));
  for (const call of ordered) {
    const reply = (content, failed) => results.push({
      type: 'tool_result', tool_use_id: call.id, content, ...(failed ? { is_error: true } : {}),
    });
    const input = call.input && typeof call.input === 'object' ? call.input : {};
    onCall(call.name, typeof input.path === 'string' ? input.path.slice(0, 80) : '');
    try {
      if (Object.hasOwn(RUN, call.name)) reply(RUN[call.name](dir, input));
      else if (opened?.names.includes(call.name)) reply(opened.run(call.name, call.id, input));
      else if (call.name === 'web_search' && search) reply(await search(input.query));
      else if (!['ask_boss', 'deliver'].includes(call.name)) reply('There is no such tool.', true);
      else if (end) reply('Ignored: one question or one delivery at a time.', true);
      else end = { id: call.id, outcome: ending(dir, { name: call.name, input }, asked, attached) };
    } catch (error) {
      // An error of the API or a stop ends the step, it is not something to tell the model.
      if (error instanceof ApiError || diskReason(error)) throw error;
      reply(error instanceof ToolError ? error.message : 'The tool failed.', true);
    }
  }
  return { results, end };
}
