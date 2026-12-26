// Stands for src/skills.js, web/hud/skills.js and web/hud/market.js in the page. It plays the demonstration only,
// which reads no sheet of know-how and has no server to ask: the office book has no tab for either.
export const skillList = () => [];
export const createMarket = () => createSkills();
export const createSkills = () => ({ key: () => '', reset() {}, draw: () => [] });
