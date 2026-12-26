// The one field of the page where the API key is pasted. Its letters go once to the game on this computer
// and are kept nowhere here: not in a draft, not in the browser.
import { h } from './dom.js';
import { field, refusal } from './forms.js';
import { t } from './i18n.js';

export function createKeyField(actions, redraw) {
  // The same box from one drawing to the next: what was pasted survives a redraw without being copied anywhere.
  // The two "ignore" ask password managers not to offer to keep it.
  const input = h('input', {
    type: 'password', id: 'api-key', 'data-f': 'apiKey', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
    'data-1p-ignore': true, 'data-lpignore': 'true',
  });
  let error = null;

  async function send(event, saved) {
    event.preventDefault();
    const key = input.value.trim();
    // Emptied at once, whatever the game answers.
    input.value = '';
    if (!key) return;
    const result = await actions.save('POST', '/api/key', { key });
    error = result.ok ? null : refusal(result.code);
    if (result.ok) {
      actions.say(t('keyfield.saved'));
      saved?.();
    }
    redraw();
  }

  return {
    draw(saved) {
      input.toggleAttribute('aria-invalid', false);
      return h('form', { class: 'keyfield', onsubmit: (event) => send(event, saved) },
        field(t('keyfield.label'), input, { hint: t('keyfield.hint'), error }),
        h('button', { type: 'submit', class: 'soft', 'data-f': 'keySave', text: t('keyfield.save') }));
    },
    clear() {
      input.value = '';
      error = null;
    },
  };
}
