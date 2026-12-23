export const escapeHtml = (value) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const oneLine = (value) => value.replace(/[\r\n\u2028\u2029]+/g, ' ').replace(/\*\//g, '* /');

// A cell starting with these is run as a formula by spreadsheets.
const csvCell = (value) => {
  const safe = /^[=+\-@\t]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
};

const fill = (template, values) => template.replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all);

const markdown = (lines, values) => `${lines.map((line) => fill(line, values)).join('\n')}\n`;

function page(content, values) {
  const safe = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, escapeHtml(v)]));
  const sections = content.pageSections.map(([head, body]) =>
    `    <section>\n      <h2>${fill(head, safe)}</h2>\n      <p>${fill(body, safe)}</p>\n    </section>`).join('\n');
  return `<!doctype html>
<html lang="${content.lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${safe.title}</title>
  <style>
    body { font: 16px/1.6 system-ui, sans-serif; max-width: 42rem; margin: 3rem auto; padding: 0 1rem; color: #1d2330; }
    h1 { line-height: 1.2; }
    section { border-top: 1px solid #dde1e8; padding-top: 0.5rem; }
    footer { margin-top: 2rem; font-size: 0.85rem; color: #6b7280; }
  </style>
</head>
<body>
  <main>
    <h1>${safe.title}</h1>
    <p>${safe.brief}</p>
${sections}
  </main>
  <footer>${escapeHtml(content.sample)}</footer>
</body>
</html>
`;
}

const code = (content, values) => `// ${content.sample}
// ${oneLine(values.title)}

export function checklist(items) {
  return items.map((item, index) => ({ step: index + 1, item, done: false }));
}

export const plan = checklist(${JSON.stringify(content.codeSteps, null, 2)});
`;

const sheet = (content, values) =>
  [content.sheetHeader, ...content.sheetRows]
    .map((row) => row.map((cell) => csvCell(fill(cell, values))).join(','))
    .join('\n') + '\n';

export function buildFiles(output, content, values) {
  const doc = (name) => markdown(content[name], values);
  switch (output) {
    case 'page': return { 'index.html': page(content, values), 'notes.md': doc('notes') };
    case 'code': return { 'checklist.js': code(content, values), 'README.md': doc('readme') };
    case 'sheet': return { 'table.csv': sheet(content, values), 'notes.md': doc('notes') };
    case 'report': return { 'report.md': doc('report') };
    default: return { 'document.md': doc('document') };
  }
}
