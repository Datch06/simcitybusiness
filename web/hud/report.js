// The way to tell us that a piece of work the AI made is wrong or out of place: a request on GitHub, written ahead.
// Nothing of the work goes with it: the person writes what they want us to know, reads it, and sends it themselves.
import { h } from './dom.js';
import { t } from './i18n.js';

export const ISSUES = 'https://github.com/Datch06/simcitybusiness/issues/new';

export const reportAddress = () => `${ISSUES}?${new URLSearchParams({ title: t('report.subject'), body: t('report.body') })}`;

export const reportLine = () => h('p', { class: 'muted' },
  h('a', { class: 'link', 'data-f': 'report', href: reportAddress(), target: '_blank', rel: 'noopener noreferrer', text: t('report.link') }),
  ' ', t('report.public'));
