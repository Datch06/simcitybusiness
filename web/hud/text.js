// "| a | b |" -> ['a', 'b']
const tableRow = (line) => (/^\s*\|.*\|\s*$/.test(line)
  ? line.trim().slice(1, -1).split(/(?<!\\)\|/).map((c) => c.trim().replaceAll('\\|', '|')) : null);

// Turns the text of a delivery into plain blocks. Nothing here ever produces HTML.
export function parseMarkdown(source) {
  const blocks = [];
  let open = null;
  let fence = null;
  for (const line of source.replace(/\r\n/g, '\n').split('\n')) {
    if (fence) {
      if (line.startsWith('```')) fence = null;
      else fence.text += `${fence.text ? '\n' : ''}${line}`;
      continue;
    }
    if (line.startsWith('```')) {
      fence = { type: 'code', text: '' };
      blocks.push(fence);
      open = null;
      continue;
    }
    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    const bullet = /^\s*(?:([-*+])|\d+[.)])\s+(.*)$/.exec(line);
    const quote = /^>\s?(.*)$/.exec(line);
    const rule = /^\s*([-*_])(\s*\1){2,}\s*$/.test(line);
    const cells = tableRow(line);
    if (!line.trim()) open = null;
    else if (cells && open?.type === 'table') {
      if (!cells.every((c) => /^:?-+:?$/.test(c))) open.rows.push(cells);
    } else if (cells) blocks.push(open = { type: 'table', rows: [cells] });
    else if (rule) {
      blocks.push({ type: 'rule' });
      open = null;
    } else if (heading) {
      blocks.push({ type: 'heading', level: heading[1].length, text: heading[2] });
      open = null;
    } else if (bullet) {
      const type = bullet[1] ? 'ul' : 'ol';
      if (open?.type !== type) blocks.push(open = { type, items: [] });
      open.items.push(bullet[2]);
    } else if (quote) {
      if (open?.type !== 'quote') blocks.push(open = { type: 'quote', text: quote[1] });
      else open.text += ` ${quote[1]}`;
    } else if (open?.type === 'p') open.text += `\n${line}`;
    else blocks.push(open = { type: 'p', text: line });
  }
  return blocks;
}

// Bold and code inside a line: [{ kind: 'text'|'b'|'code', text }]. A link shows its address: the reader
// sees where it leads, and nothing here can be clicked by mistake.
export const inline = (value) => value.replace(/(?<!`)\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, text, link) => (text === link ? link : `${text} (${link})`))
  .split(/(\*\*[^*]+\*\*|`[^`]+`)/).filter(Boolean).map((part) => {
  if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return { kind: 'b', text: part.slice(2, -2) };
  if (part.startsWith('`') && part.endsWith('`') && part.length > 2) return { kind: 'code', text: part.slice(1, -1) };
  return { kind: 'text', text: part };
});

export function parseCsv(source) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < source.length; i += 1) {
    const c = source[i];
    if (quoted) {
      if (c === '"' && source[i + 1] === '"') { cell += '"'; i += 1; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
