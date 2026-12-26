// Know-how: the sheets that come with the game, who has them, and a box to turn one off.
import { api } from './api.js';
import { h } from './dom.js';
import { t } from './i18n.js';
import { check, refusal, warning } from './forms.js';

// What moves the list: the language, the team, and what is turned off.
const key = (state) => JSON.stringify([state.company.locale, state.settings.skillsOff, state.employees.map((e) => [e.id, e.name])]);

export function createSkills(actions, redraw) {
  let list = null;
  let loaded = '';
  let error = '';

  const load = (state) => {
    if (key(state) === loaded) return;
    loaded = key(state);
    api('GET', '/api/skills').then((r) => { list = r.skills; redraw(); }).catch(actions.fail);
  };

  async function turn(state, id, on) {
    error = '';
    const off = state.settings.skillsOff.filter((each) => each !== id);
    const result = await actions.save('PATCH', '/api/settings', { skillsOff: on ? off : [...off, id] });
    if (!result.ok) error = refusal(result.code);
    redraw();
  }

  const sheet = (state, skill) => h('li', { class: 'box' },
    h('p', {}, h('b', { text: skill.title })),
    h('p', { text: skill.about }),
    h('p', { class: 'muted', text: t(skill.enabled ? 'skills.who' : 'skills.none') }),
    skill.enabled && skill.closest.length > 0 && h('p', { class: 'muted', text: t('skills.closest', { names: skill.closest.join(', ') }) }),
    check({
      checked: skill.enabled, 'data-f': `skill-${skill.id}`, 'aria-label': `${t('skills.use')}: ${skill.title}`,
      onchange: (e) => turn(state, skill.id, e.target.checked),
    }, t('skills.use')));

  return {
    key,
    reset() { list = null; loaded = ''; error = ''; },
    draw({ state }) {
      load(state);
      return [
        h('h3', { text: t('skills.title') }),
        h('p', { class: 'muted', text: t('skills.explain') }),
        warning(error),
        list ? h('ul', { class: 'cards' }, list.map((skill) => sheet(state, skill))) : h('p', { class: 'muted', text: t('piece.loading') }),
      ];
    },
  };
}
