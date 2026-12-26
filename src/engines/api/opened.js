// The folders a job was given: two tools that read, none that writes. Whether a folder is still open is asked at
// every call, and again before anything read in it leaves: the boss closes a folder at once, even in mid-job.
import { ToolError } from './files.js';

const schema = (properties, required) => ({ type: 'object', properties, required, additionalProperties: false });
const string = (description) => ({ type: 'string', description });
const folder = string('One of "folders_opened_by_the_boss".');

export const FOLDER_TOOLS = [
  { name: 'list_folder', description: 'List one level of a folder the boss opened: its folders, and the text files you can read.',
    input_schema: schema({ folder, path: string('A folder inside it, such as "2025/invoices". Leave out for its top.') }, ['folder']) },
  { name: 'read_folder_file', description: 'Read a text file of a folder the boss opened. You cannot change it.',
    input_schema: schema({ folder, path: string('Relative path inside that folder.') }, ['folder', 'path']) },
];

const CLOSED = 'The boss closed this folder. What was read there is not shown.';
const LINKS = /(?:https?:)?\/\/[^\s"'<>)\]}`\\|]+/gi;

// -> null when the job has no such access. `folders` is the list of the company (src/folders.js),
// `session` remembers what came from where.
export function openedFolders({ folders, mission, session, key }) {
  if (!mission.folders || !folders) return null;
  const given = (name) => {
    const found = mission.folders.find((f) => f.name === name);
    if (!found) throw new ToolError('This mission has no such folder.');
    return found;
  };
  // A key left in a note of the player goes nowhere it should not.
  const clean = (text) => text.replaceAll(key, '[API key removed]').replace(/sk-ant-[A-Za-z0-9_-]{8,}/g, '[API key removed]');
  const isOpen = (id) => folders.list().some((f) => f.id === id);

  return {
    names: FOLDER_TOOLS.map((tool) => tool.name),

    // -> the result of one call, as a text
    run(name, call, input) {
      const { id, name: label } = given(input.folder);
      const relative = typeof input.path === 'string' ? input.path.replace(/\/+$/, '') : '';
      let result;
      if (name === 'list_folder') result = clean(JSON.stringify(folders.entries(id, relative)));
      else {
        const { text, bytes } = folders.read(id, relative);
        result = clean(text);
        session.read.push({ folder: id, path: `${label}/${relative}`, bytes });
        // An address the file holds was not made up.
        session.gave += `\n${(result.match(LINKS) ?? []).join('\n')}`;
      }
      session.fromFolder[call] = id;
      return result;
    },

    // Takes out of a message not sent yet what came from a folder closed since.
    shut(blocks) {
      if (!Array.isArray(blocks)) return;
      for (const block of blocks) {
        const from = block.type === 'tool_result' && session.fromFolder[block.tool_use_id];
        if (from && !isOpen(from)) Object.assign(block, { content: CLOSED, is_error: true });
      }
    },

    // The paths read so far, each once. With `open`, only those of folders still open.
    read({ open = false } = {}) {
      const list = open ? session.read.filter((f) => isOpen(f.folder)) : session.read;
      return [...new Map(list.map(({ path, bytes }) => [path, { path, bytes }])).values()];
    },
  };
}
