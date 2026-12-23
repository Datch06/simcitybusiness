// Jobs to give in one click, so that an empty desk always offers something to do.
import { api } from './api.js';
import { avatar } from './avatar.js';
import { h } from './dom.js';
import { t } from './i18n.js';
import { pickIdeas, whoFor } from './model.js';

const EXAMPLES = ['example.1', 'example.2', 'example.3'];

export function createIdeas(actions) {
  let list = [];
  let wanted = '';
  let busy = false;

  function load(state) {
    const key = JSON.stringify([state.company.locale, state.settings.engine, state.packs.map((p) => [p.id, p.version])]);
    if (key === wanted) return;
    wanted = key;
    api('GET', '/api/ideas').then((data) => { list = data.ideas; actions.refresh(); }).catch(actions.fail);
  }

  // Only what somebody here knows how to do: a new trade brings its own ideas.
  const shown = (state) => pickIdeas(list.filter((i) => whoFor(state, i.roleId)), state.missions, state.company.day, {
    isNew: (idea) => { const { id } = whoFor(state, idea.roleId); return !state.missions.some((m) => m.employeeId === id); },
  });

  return {
    // What the panel around it must watch to know when to draw again.
    key: (state) => { load(state); return shown(state).map((i) => i.id); },
    draw(state) {
      if (state.energy.used >= state.energy.max) return null;
      const row = (id, face, title, text, onclick) => h('li', {}, h('button', { type: 'button', class: 'idea', 'data-f': `i${id}`, onclick },
        face, h('span', {}, h('b', { text: title }), text && h('small', { text })), h('i', { class: 'plus', 'aria-hidden': 'true', text: '+' })));
      const given = shown(state).map((idea) => {
        const who = whoFor(state, idea.roleId);
        const room = state.rooms.find((r) => r.id === who?.roomId);
        return row(idea.id, who && avatar(who, room, 40), idea.title, idea.brief, async () => {
          if (busy) return;
          busy = true;
          await actions.create({ title: idea.title, brief: idea.brief, ...(who && { employeeId: who.id }) });
          busy = false;
        });
      });
      // Real work costs money: an example only fills the box.
      const examples = state.settings.engine === 'demo' ? [] : EXAMPLES.map((key) => row(key, null, t(key), '', () => actions.suggest(t(key))));
      const all = given.length ? given : examples;
      return all.length ? h('div', { class: 'ideas' }, h('h3', { text: t('ideas.title') }), h('ul', {}, all)) : null;
    },
  };
}
