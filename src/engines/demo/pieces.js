// Jobs the demo knows by heart: short pieces written in advance, worth reading. Some first versions hide
// a mistake against the brief, so that saying yes or no means something without any AI.
import { packContent } from '../../packs/install.js';
import { readTexts } from '../../i18n/index.js';
import { CODES, language } from '../../../web/languages.js';
import { escapeHtml } from './files.js';

const own = (code) => readTexts(new URL(`./pieces.${code}.json`, import.meta.url));

// The pieces in one language, English for each one it does not have. A piece keeps the language it is written in.
function table(wanted) {
  const { code } = language(wanted);
  const english = own('en');
  const said = own(code) ?? {};
  const byId = new Map((said.pieces ?? []).map((p) => [p.id, p]));
  return {
    sample: said.sample ?? english.sample, after: said.after ?? english.after, starters: english.starters,
    pieces: english.pieces.map((p) => (byId.has(p.id) ? { ...byId.get(p.id), locale: code } : { ...p, locale: 'en' })),
  };
}

const fill = (template, values) => template.replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all);

// A title written by hand works as well as a picked one, in any language.
const written = () => CODES.flatMap((code) => table(code).pieces);

export function findPiece(title, among = written()) {
  const wanted = title.trim().toLowerCase();
  return among.find((p) => p.title.toLowerCase() === wanted) ?? null;
}

// The examples of the installed packs, in the same shape.
export const samplePieces = (dataDir, packs = []) => CODES.flatMap((locale) =>
  packContent(dataDir, packs, locale).flatMap((pack) => pack.samples).map(({ title, summary, file, body, flaw, right, wrong }) => ({
    title, summary, locale, files: { [file]: body.split('\n') }, ...(flaw && { flaw, mistakes: [{ file, right, wrong }] }),
  })));

// What the page may show as ideas. Never says which ones hide a mistake.
export const ideas = (locale) => {
  const { pieces, starters } = table(locale);
  return pieces.filter((p) => !starters.includes(p.id)).map(({ id, title, brief, roleId }) => ({ id, title, brief, roleId }));
};

export const starters = (locale) => {
  const { pieces, starters: ids } = table(locale);
  return ids.map((id) => pieces.find((p) => p.id === id));
};

// Dark text on a light color, light text on a dark one.
const inkOn = (color) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  return r * 0.3 + g * 0.59 + b * 0.11 > 125 ? '#33241a' : '#fff8e8';
};

const ART = {
  window: `<svg viewBox="0 0 200 130" width="200" height="130" aria-hidden="true">
      <rect x="10" y="8" width="180" height="114" rx="12" fill="#fff8e8" stroke="#33241a" stroke-width="4"/>
      <path d="M10 34h180" stroke="#33241a" stroke-width="4"/><circle cx="28" cy="21" r="5" fill="#33241a"/><circle cx="44" cy="21" r="5" fill="#33241a"/>
      <rect x="28" y="50" width="90" height="12" rx="6" fill="#33241a"/><rect x="28" y="72" width="144" height="8" rx="4" fill="#d8c7a8"/>
      <rect x="28" y="88" width="120" height="8" rx="4" fill="#d8c7a8"/><rect x="28" y="102" width="56" height="12" rx="6" fill="#f2bd45"/>
    </svg>`,
  sun: `<svg viewBox="0 0 200 110" width="200" height="110" aria-hidden="true">
      <g stroke="#fff8e8" stroke-width="8" stroke-linecap="round"><path d="M100 12v14M46 30l10 12M154 30l-10 12M18 78l15 5M182 78l-15 5"/></g>
      <path d="M48 108a52 52 0 0 1 104 0z" fill="#fff8e8"/><path d="M62 108a38 38 0 0 1 76 0z" fill="#ffe27a"/>
    </svg>`,
};

function poster({ art, color, heading, line, rows = [], tag }, { locale, sample, note }) {
  const back = /^#[0-9a-f]{6}$/i.test(color) ? color : '#f2bd45';
  const text = escapeHtml;
  const list = rows.map(([a, b]) => `<tr><th>${text(a)}</th><td>${text(b)}</td></tr>`).join('');
  return `<!doctype html>
<html lang="${locale}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${text(heading)}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; align-content: center; gap: 14px; padding: 22px; text-align: center;
      font: 18px/1.4 ui-rounded, system-ui, sans-serif; background: ${back}; color: ${inkOn(back)}; }
    h1 { margin: 0; font-size: 44px; line-height: 1.05; overflow-wrap: anywhere; }
    p { margin: 0; max-width: 22em; }
    b { padding: 8px 18px; border-radius: 30px; background: #33241a; color: #fff8e8; }
    th, td { padding: 4px 10px; text-align: left; }
    small { font-size: 12px; opacity: .8; }
  </style>
</head>
<body>
  ${ART[art] ?? ''}
  <h1>${text(heading)}</h1>
  <p>${text(line)}</p>
  ${list && `<table>${list}</table>`}
  <b>${text(tag)}</b>
  <small>${text(note ? `${sample} ${note}` : sample)}</small>
</body>
</html>
`;
}

// name -> content, for one version of a piece. Without a word from the player, the mistake is still there.
export function buildPiece(piece, { answer = '', fix = '', author }) {
  const { sample, after } = table(piece.locale);
  const note = fix && fill(after, { fix });
  const picks = piece.ask?.picks ?? [];
  const chosen = piece.ask?.options.indexOf(answer) ?? -1;
  const values = { answer: answer || piece.ask?.options[0], pick: picks[chosen] ?? picks[0], author, sample };
  // The first version has its mistake, the one that comes back does not.
  const spoil = (name, text) => (fix ? [] : piece.mistakes ?? []).filter((m) => m.file === name)
    .reduce((all, { right, wrong }) => all.replaceAll(right, wrong), text);
  return Object.fromEntries(Object.entries(piece.files).map(([name, body]) => {
    if (!Array.isArray(body)) {
      const filled = Object.fromEntries(Object.entries(body).map(([k, v]) => [k, typeof v === 'string' ? fill(spoil(name, v), values) : v]));
      return [name, poster(filled, { locale: piece.locale, sample, note })];
    }
    const text = spoil(name, body.join('\n'));
    // One line each: what the player typed must not turn into a heading or a list.
    const oneLine = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, String(v ?? '').replace(/\s+/g, ' ')]));
    const foot = name.endsWith('.md') ? `\n\n${note ? `${note.replace(/\s+/g, ' ')}\n\n` : ''}> ${sample}` : '';
    return [name, `${fill(text, oneLine)}${foot}\n`];
  }));
}
