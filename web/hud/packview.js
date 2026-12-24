// Everything a pack holds, shown before it is installed. Its words are shown as text, never run.
import { LANGUAGES } from '../languages.js';
import { h } from './dom.js';
import { has, locale, packName, t } from './i18n.js';
import { fileView } from './piece.js';
import { scheduleText } from './rounds.js';

const finding = (f) => h('li', { class: f.level },
  h('b', { text: t(f.level === 'block' ? 'packs.blocks' : 'packs.warns') }), ' ',
  h('span', { text: has(`finding.${f.code}`) ? t(`finding.${f.code}`) : f.message }),
  h('small', { class: 'muted', text: [f.line ? `${f.file}:${f.line}` : f.file, f.code === 'invalid_pack' && f.message].filter(Boolean).join(' · ') }));

// Every language of the instructions stays readable: any one of them may guide the people hired.
const role = (english) => {
  const r = { ...english, ...english[locale()] };
  const others = LANGUAGES.map((l) => ({ name: l.name, text: l.code === 'en' ? english.instructions : english[l.code]?.instructions }))
    .filter((other) => other.text && other.text !== r.instructions);
  return h('li', { class: 'box' },
    h('p', {}, h('b', { text: r.title })),
    h('p', { text: r.description }),
    h('p', { class: 'muted', text: t('packs.tools', { tools: r.tools.map((name) => t(`tool.${name}`)).join(', ') }) }),
    h('details', {}, h('summary', { 'data-f': `read-${r.id}`, text: t('packs.instructions') }),
      h('pre', { class: 'plain', text: r.instructions }),
      others.map(({ name, text }) => [h('p', { class: 'muted', text: t('packs.otherLanguage', { language: name }) }), h('pre', { class: 'plain', text })])));
};

// The finished pieces of a pack, in the player's language when it has them.
const sample = (english) => {
  const s = english[locale()] ?? english;
  return h('li', { class: 'box' }, h('details', {}, h('summary', { 'data-f': `sample-${s.id}`, text: s.title }),
    h('p', { class: 'muted', text: s.brief }), fileView(s.file, s.body)));
};

// An entry may be called "constructor": only what the pack wrote counts.
const own = (table, id) => (table && Object.hasOwn(table, id) ? table[id] : undefined);

const part = (title, list) => (list ? [h('h3', { text: title }), list] : null);

// One line of a file can match the same warning twice, in one language and in the other.
const once = (findings) => [...new Map(findings.map((f) => [`${f.code}:${f.file}:${f.line}`, f])).values()];

export function packContents({ manifest, roles, samples, files, findings, ok }) {
  const words = manifest?.[locale()] ?? {};
  return [
    h('h3', { id: 'pack-name', tabindex: -1, text: manifest ? `${packName(manifest)} ${manifest.version}` : t('packs.unreadable') }),
    manifest && h('p', { class: 'muted', text: t('packs.by', { author: manifest.author, license: manifest.license }) }),
    h('p', { class: 'advice', text: t(ok ? 'packs.data' : 'packs.refused') }),
    findings.length > 0 ? h('ul', { class: 'findings' }, once(findings).map(finding)) : h('p', { class: 'muted', text: t('packs.clean') }),
    part(t('packs.roles'), roles.length > 0 && h('ul', { class: 'cards' }, roles.map(role))),
    part(t('packs.samples'), samples.length > 0 && h('ul', { class: 'cards' }, samples.map(sample))),
    part(t('packs.decor'), manifest?.decor && h('ul', {}, manifest.decor.map((d) => h('li', { text: t('packs.decorLine', { name: own(words.decor, d.itemId) ?? d.name, price: d.price }) })))),
    part(t('packs.rooms'), manifest?.rooms && h('ul', {}, manifest.rooms.map((r) => h('li', { text: own(words.rooms, r.id) ?? r.name })))),
    part(t('packs.rounds'), manifest?.rounds && h('ul', {}, manifest.rounds.map((round) => ({ ...round, ...own(words.rounds, round.id) })).map((r) => h('li', {},
      h('b', { text: r.title }), ` · ${scheduleText(r.days, r.at)}`, h('p', { class: 'muted', text: r.brief }))))),
    h('details', {}, h('summary', { 'data-f': 'files', text: t('packs.files', { n: files.length }) }), h('ul', {}, files.map((f) => h('li', { text: f })))),
  ];
}
