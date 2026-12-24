// What happens, said once and calmly to those who do not see the screen.
import { h } from './dom.js';
import { t } from './i18n.js';

const KEPT_MS = 10_000;

// box: a polite live region, always in the page. Only what is added to it is read.
export const createSaid = (box, kept = KEPT_MS) => (text) => {
  const line = h('p', { text });
  box.append(line);
  setTimeout(() => line.remove(), kept);
};

// Something new waits for the player: who, and about what.
export const news = ({ type, employee, mission }) => t(`news.${type}`, { name: employee?.name ?? '', title: mission?.title ?? '' });
