// Everything a pack holds, shown before it is installed. Its words are shown as text, never run.
import { h } from './dom.js';
import { has, t } from './i18n.js';
import { scheduleText } from './rounds.js';

const finding = (f) => h('li', { class: f.level },
  h('b', { text: t(f.level === 'block' ? 'packs.blocks' : 'packs.warns') }), ' ',
  h('span', { text: has(`finding.${f.code}`) ? t(`finding.${f.code}`) : f.message }),
  h('small', { class: 'muted', text: [f.line ? `${f.file}:${f.line}` : f.file, f.code === 'invalid_pack' && f.message].filter(Boolean).join(' · ') }));

const role = (r) => h('li', { class: 'box' },
  h('p', {}, h('b', { text: r.title })),
  h('p', { text: r.description }),
  h('p', { class: 'muted', text: t('packs.tools', { tools: r.tools.map((name) => t(`tool.${name}`)).join(', ') }) }),
  h('details', {}, h('summary', { 'data-f': `read-${r.id}`, text: t('packs.instructions') }), h('pre', { class: 'plain', text: r.instructions })));

const part = (title, list, note) => (list ? [h('h3', { text: title }), note && h('p', { class: 'muted', text: note }), list] : null);

// One line of a file can match the same warning twice, in one language and in the other.
const once = (findings) => [...new Map(findings.map((f) => [`${f.code}:${f.file}:${f.line}`, f])).values()];

export function packContents({ manifest, roles, files, findings, ok }) {
  return [
    h('h3', { id: 'pack-name', tabindex: -1, text: manifest ? `${manifest.name} ${manifest.version}` : t('packs.unreadable') }),
    manifest && h('p', { class: 'muted', text: t('packs.by', { author: manifest.author, license: manifest.license }) }),
    h('p', { class: 'advice', text: t(ok ? 'packs.data' : 'packs.refused') }),
    findings.length > 0 ? h('ul', { class: 'findings' }, once(findings).map(finding)) : h('p', { class: 'muted', text: t('packs.clean') }),
    part(t('packs.roles'), roles.length > 0 && h('ul', { class: 'cards' }, roles.map(role))),
    part(t('packs.decor'), manifest?.decor && h('ul', {}, manifest.decor.map((d) => h('li', { text: t('packs.decorLine', { name: d.name, price: d.price }) })))),
    part(t('packs.rooms'), manifest?.rooms && h('ul', {}, manifest.rooms.map((r) => h('li', { text: r.name }))), t('packs.roomsNote')),
    part(t('packs.rounds'), manifest?.rounds && h('ul', {}, manifest.rounds.map((r) => h('li', {},
      h('b', { text: r.title }), ` · ${scheduleText(r.days, r.at)}`, h('p', { class: 'muted', text: r.brief })))), t('packs.roundsNote')),
    h('details', {}, h('summary', { 'data-f': 'files', text: t('packs.files', { n: files.length }) }), h('ul', {}, files.map((f) => h('li', { text: f })))),
  ];
}
