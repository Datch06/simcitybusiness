// Pieces shared by the panels of the office book.
import { h } from './dom.js';
import { has, locale, t } from './i18n.js';

export const failureText = (error) => (has(`fail.${error}`) ? t(`fail.${error}`) : t('fail.other'));

export const money = (usd) => new Intl.NumberFormat(locale(), {
  style: 'currency', currency: 'USD', maximumFractionDigits: usd > 0 && usd < 0.01 ? 4 : 2,
}).format(usd);

// An amount as the player would type it: their decimal sign, no space between thousands.
export const typedAmount = (value) => new Intl.NumberFormat(locale(), { useGrouping: false, maximumFractionDigits: 6 }).format(value);

// What was typed, as a number. Anything else goes as it is, for the game to refuse.
export function readAmount(typed) {
  const value = typed.trim().replace(',', '.');
  return value && Number.isFinite(Number(value)) ? Number(value) : value;
}

// The lowest and the highest usual price among those who may take a job: a trade that searches the web costs more.
export function priceSpan(quote, people = []) {
  const prices = people.map((p) => (quote.searchers?.includes(p.id) ? quote.web.usualUsd : quote.usualUsd));
  if (!prices.length) prices.push(quote.usualUsd);
  return { low: Math.min(...prices), high: Math.max(...prices) };
}

export function usualPrice(quote, people) {
  const { low, high } = priceSpan(quote, people);
  return money(low) === money(high) ? money(low) : t('price.span', { low: money(low), high: money(high) });
}

// What a real job costs and what it can never pass, before it is given. A range warns by its higher end.
export function priceNote({ quote, settings, apiKeyPresent }, people) {
  if (!apiKeyPresent) return t('price.noKey');
  const { high } = priceSpan(quote, people);
  const params = { usual: usualPrice(quote, people), max: money(settings.missionBudgetUsd), left: money(quote.leftTodayUsd) };
  if (quote.leftTodayUsd < high) return t('price.day', params);
  return t(high > settings.missionBudgetUsd ? 'price.cap' : 'price.usual', params);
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
