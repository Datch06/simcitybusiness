import { answerQuestion, createMission, decideDelivery, resumeWork, retryMission, stopMission } from '../core/commands-missions.js';
import { addPack, dropPack, inspectPack } from '../core/commands-packs.js';
import { notFound } from '../core/errors.js';
import * as world from '../core/commands-world.js';
import { gameOptions, jobIdeas, shippedPacks } from '../core/options.js';
import { skillList } from '../skills.js';

const ok = () => ({ ok: true });

// Without a market address there is no such address.
const marketOf = (c) => {
  if (!c.market) throw notFound('address', '/api/market');
  return c.market;
};

// [method, path, (company, body, id) => answer]. Nothing here knows about HTTP: the version that plays in the page calls it too.
const ROUTES = [
  ['GET', '/api/state', (c) => c.view()],
  ['GET', '/api/options', (c) => gameOptions(c)],
  ['GET', '/api/ideas', (c) => ({ ideas: jobIdeas(c) })],
  ['GET', '/api/skills', (c) => ({ skills: skillList(c) })],
  ['POST', '/api/company', (c, body) => { world.foundCompany(c, body); return c.view(); }],
  ['PATCH', '/api/company', (c, body) => { world.renameCompany(c, body); return c.view(); }],
  ['POST', '/api/missions', (c, body) => createMission(c, body)],
  ['POST', '/api/missions/:id/stop', (c, _, id) => ok(stopMission(c, id))],
  ['POST', '/api/missions/:id/retry', (c, body, id) => ok(retryMission(c, id, body))],
  ['POST', '/api/work/resume', (c) => ok(resumeWork(c))],
  ['POST', '/api/questions/:id/answer', (c, body, id) => ok(answerQuestion(c, id, body))],
  ['POST', '/api/deliveries/:id/decide', (c, body, id) => ok(decideDelivery(c, id, body))],
  ['POST', '/api/employees', (c, body) => world.hire(c, body)],
  ['POST', '/api/rooms', (c, body) => world.addRoom(c, body)],
  ['POST', '/api/rules', (c, body) => world.addRule(c, body)],
  ['DELETE', '/api/rules/:id', (c, _, id) => ok(world.removeRule(c, id))],
  ['POST', '/api/rounds', (c, body) => world.addRound(c, body)],
  ['PATCH', '/api/rounds/:id', (c, body, id) => ok(world.changeRound(c, id, body))],
  ['DELETE', '/api/rounds/:id', (c, _, id) => ok(world.removeRound(c, id))],
  ['POST', '/api/folders', (c, body) => world.openFolder(c, body)],
  ['DELETE', '/api/folders/:id', (c, _, id) => ok(world.closeFolder(c, id))],
  ['GET', '/api/shop',(c) => ({ items: world.shop(c) })],
  ['POST', '/api/shop/buy', (c, body) => world.buy(c, body)],
  ['GET', '/api/market', (c) => marketOf(c).look(c.state.company?.locale)],
  ['POST', '/api/market/:id/take', (c, body, id) => marketOf(c).take(id, body)],
  ['GET', '/api/packs', (c) => ({ packs: c.state.packs })],
  ['GET', '/api/packs/shipped', (c) => ({ packs: shippedPacks(c) })],
  ['POST', '/api/packs/check', (c, body) => inspectPack(c, body)],
  ['POST', '/api/packs/install', (c, body) => addPack(c, body)],
  ['DELETE', '/api/packs/:id', (c, _, id) => ok(dropPack(c, id))],
  ['POST', '/api/quests/:id/claim', (c, _, id) => world.claimQuest(c, id)],
  ['PATCH', '/api/settings', (c, body) => { world.changeSettings(c, body); return c.view().settings; }],
].map(([method, route, run]) => ({
  method, run, pattern: new RegExp(`^${route.replace(':id', '([\\w:-]+)')}$`),
}));

export function findRoute(method, pathname) {
  for (const route of ROUTES) {
    const match = route.method === method && route.pattern.exec(pathname);
    if (match) return { run: route.run, id: match[1] };
  }
  return null;
}
