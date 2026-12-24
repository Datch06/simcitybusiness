// How many parts of a text may be drawn. A table of 190,000 empty cells is a small file, and stops a page.
export function roomFor(parts) {
  let left = parts;
  const room = {
    cut: false,
    take() {
      if (left > 0) left -= 1;
      else room.cut = true;
      return !room.cut;
    },
  };
  return room;
}

// "| a | b |" -> ['a', 'b']
const tableRow = (line) => (/^\s*\|.*\|\s*$/.test(line)
  ? line.trim().slice(1, -1).split(/(?<!\\)\|/).map((c) => c.trim().replaceAll('\\|', '|')) : null);

// Turns the text of a delivery into plain blocks. Nothing here ever produces HTML.
export function parseMarkdown(source, room = roomFor(Infinity)) {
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
      if (!room.take()) break;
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
    if (!line.trim()) {
      open = null;
      continue;
    }
    if (cells) {
      const drawn = cells.every((c) => /^:?-+:?$/.test(c)) && open?.type === 'table' ? [] : cells.filter(() => room.take());
      if (open?.type !== 'table') blocks.push(open = { type: 'table', rows: [] });
      if (drawn.length) open.rows.push(drawn);
      if (room.cut) break;
      continue;
    }
    // A line that goes on with a paragraph or a quote adds no part.
    const goesOn = !rule && !heading && !bullet && open?.type === (quote ? 'quote' : 'p');
    if (!goesOn && !room.take()) break;
    if (rule) {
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
export function inline(value, room = roomFor(Infinity)) {
  const parts = value
    .replace(/(?<!`)\[([^[\]]{1,500})\]\((https?:\/\/[^\s)]{1,2000})\)/g, (_, text, link) => (text === link ? link : `${text} (${link})`))
    .split(/(\*\*[^*]+\*\*|`[^`]+`)/).filter(Boolean);
  const drawn = [];
  for (const [index, part] of parts.entries()) {
    if (!room.take()) {
      // The rest is still there to read, without its marks.
      drawn.push({ kind: 'text', text: parts.slice(index).join('') });
      break;
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) drawn.push({ kind: 'b', text: part.slice(2, -2) });
    else if (part.startsWith('`') && part.endsWith('`') && part.length > 2) drawn.push({ kind: 'code', text: part.slice(1, -1) });
    else drawn.push({ kind: 'text', text: part });
  }
  return drawn;
}

export function parseCsv(source, room = roomFor(Infinity)) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const endCell = () => {
    if (room.take()) row.push(cell);
    cell = '';
    return !room.cut;
  };
  const endRow = () => {
    if (row.length) rows.push(row);
    row = [];
  };
  for (let i = 0; i < source.length; i += 1) {
    const c = source[i];
    if (quoted) {
      if (c === '"' && source[i + 1] === '"') { cell += '"'; i += 1; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { if (!endCell()) break; }
    else if (c === '\n') { if (!endCell()) break; endRow(); }
    else if (c !== '\r') cell += c;
  }
  if (!room.cut && (cell || row.length)) endCell();
  endRow();
  return rows;
}
