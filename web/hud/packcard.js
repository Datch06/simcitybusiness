// One pack on a card: who would arrive, what they do, and a piece of their work already finished.
import { avatar } from './avatar.js';
import { h } from './dom.js';
import { t } from './i18n.js';
import { fileView } from './piece.js';

// The team, each one with a face, a name and a trade. The face is the one that walks into the office.
export const teamList = (pack) => h('ul', { class: 'team' }, pack.team.map((who) => h('li', {},
  avatar(who, pack.room, 42),
  h('span', {}, h('b', { text: who.person || who.title }), who.person && h('em', { text: who.title }), h('small', { text: who.description })))));

const byline = (pack, sample) => {
  const who = pack.team.find((r) => r.id === sample.roleId);
  return who?.person || who?.title || '';
};

// A finished piece as the player would receive it. Folded: the beginning is enough to judge the hand.
function example(pack, sample, open, toggle) {
  const id = `sample-${pack.id}`;
  return h('figure', { class: `sample${open ? ' open' : ''}` },
    h('figcaption', {}, h('small', { text: t('packs.example', { name: byline(pack, sample) }) }), h('b', { text: sample.title })),
    h('div', { class: 'paper', id }, h('p', { class: 'asked' }, h('b', { text: t('delivery.asked') }), ' ', h('span', { text: sample.brief })), fileView(sample.file, sample.body)),
    h('button', { type: 'button', class: 'link', 'data-f': `read-${pack.id}`, 'aria-expanded': String(open), 'aria-controls': id, onclick: toggle,
      text: t(open ? 'packs.exampleLess' : 'packs.exampleMore') }));
}

// `ui`: { open, busy, toggle, add, look, visit }
export function packCard(pack, { here, update }, ui) {
  const { needed, free, nextLevel } = pack.office;
  const locked = needed > free;
  const label = (text) => `${text}: ${pack.name}`;
  const button = (kind, f, text, onclick, disabled = false) =>
    h('button', { type: 'button', class: kind, 'data-f': `${f}-${pack.id}`, 'aria-label': label(text), onclick, disabled, text });
  const ready = here && !update;
  const when = locked ? (nextLevel ? t('packs.needPlot', { n: nextLevel }) : t('packs.openFull')) : t('packs.canCome');
  return h('li', { class: `pack${ready ? ' here' : ''}`, style: `--room:${pack.room?.color ?? '#b98a5e'}` },
    h('h4', {}, h('span', { text: pack.name }), ready && h('small', { class: 'tag', text: t('packs.have') })),
    pack.about && h('p', { text: pack.about }),
    teamList(pack),
    !ready && h('p', { class: `when${locked ? ' locked' : ''}`, text: when }),
    h('div', { class: 'row' },
      ready ? button('soft', 'visit', t('packs.visit'), ui.visit)
        : button('primary', 'add', t(update ? 'packs.update' : 'packs.welcome'), ui.add, ui.busy || (locked && !update)),
      button('link', 'look', t('packs.look'), ui.look)),
    pack.samples[0] && example(pack, pack.samples[0], ui.open, ui.toggle),
    pack.samples.length > 1 && h('p', { class: 'muted', text: t('packs.alsoDoes', { list: pack.samples.slice(1).map((s) => s.title).join(' · ') }) }),
    !ready && pack.kinds.includes('rounds') && h('p', { class: 'muted', text: t('packs.withRound') }));
}
