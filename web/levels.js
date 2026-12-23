// What each level brings into view, drawn by the office and announced by the page.
// "plot" is a free piece of land to build on; the rest stands in the front garden for good.
export const LEVELS = { 1: 'sign', 2: 'plot', 3: 'truck', 4: 'plot', 5: 'pond', 6: 'plot', 7: 'balloon', 8: 'plot', 9: 'statue', 10: 'plot' };

export const nextLevel = (level) => (LEVELS[level + 1] ? level + 1 : null);
