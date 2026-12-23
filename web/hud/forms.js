// Pieces shared by the panels of the office book.
import { h } from './dom.js';
import { has, locale, t } from './i18n.js';

export const failureText = (error) => (has(`fail.${error}`) ? t(`fail.${error}`) : t('fail.other'));

export const money = (usd) => new Intl.NumberFormat(locale(), {
  style: 'currency', currency: 'USD', maximumFractionDigits: usd > 0 && usd < 0.01 ? 4 : 2,
}).format(usd);

// What a real job costs and what it can never pass, before it is given.
export function priceNote({ quote, settings, apiKeyPresent }) {
  if (!apiKeyPresent) return t('price.noKey');
  const params = { usual: money(quote.usualUsd), max: money(settings.missionBudgetUsd), left: money(quote.leftTodayUsd) };
  if (quote.leftTodayUsd < quote.usualUsd) return t('price.day', params);
  return t(quote.usualUsd > settings.missionBudgetUsd ? 'price.cap' : 'price.usual', params);
}

export const refusal = (code) => (has(`error.${code}`) ? t(`error.${code}`) : t('error.other'));

export const warning = (text) => text && h('p', { class: 'warning', role: 'alert', text });

export function field(label, control, { hint, error } = {}) {
  if (error) control.setAttribute('aria-invalid', 'true');
  return h('div', { class: 'field' },
    h('label', { for: control.id, text: label }), control,
    hint && h('small', { class: 'muted', text: hint }),
    warning(error));
}

export const check = (props, label, hint) => h('label', { class: 'check' },
  h('input', { type: 'checkbox', ...props }), h('span', {}, h('b', { text: label }), hint && h('small', { text: hint })));

export const choices = (list, chosen) => list.map(([value, text]) => h('option', { value, text, selected: value === chosen }));

export function command(line) {
  const code = h('code', { text: line });
  const button = h('button', {
    type: 'button', class: 'soft', 'data-f': 'copy', text: t('copy'),
    onclick: async () => {
      try {
        await navigator.clipboard.writeText(line);
        button.textContent = t('copy.done');
      } catch {
        getSelection().selectAllChildren(code);
        button.textContent = t('copy.manual');
      }
    },
  });
  return h('div', { class: 'command' }, code, button);
}
