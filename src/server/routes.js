import fs from 'node:fs';
import { answerQuestion, createMission, decideDelivery, resumeWork, retryMission, stopMission } from '../core/commands-missions.js';
import { addPack, dropPack, inspectPack } from '../core/commands-packs.js';
import * as world from '../core/commands-world.js';
import { missionDir } from '../core/delivery.js';
import { notFound } from '../core/errors.js';
import { gameOptions, jobIdeas, shippedPacks } from '../core/options.js';
import { contentType, resolveInside, send } from './static.js';

const ok = () => ({ ok: true });

// [method, path, (company, body, id) => answer]
const ROUTES = [
  ['GET', '/api/state', (c) => c.view()],
  ['GET', '/api/options', (c) => gameOptions(c)],
  ['GET', '/api/ideas', (c) => ({ ideas: jobIdeas(c) })],
  ['POST', '/api/company', (c, body) => { world.foundCompany(c, body); return c.view(); }],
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
  ['GET', '/api/shop', (c) => ({ items: world.shop(c) })],
  ['POST', '/api/shop/buy', (c, body) => world.buy(c, body)],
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

export const FILE_ROUTE = /^\/api\/deliveries\/([\w-]+)\/file$/;

export function serveDeliveryFile(req, res, company, id, relative) {
  const delivery = company.state.deliveries.find((d) => d.id === id);
  if (!delivery?.files.some((f) => f.path === relative)) throw notFound('file', relative);
  const file = resolveInside(missionDir(company.dir, delivery.missionId), relative);
  return send(req, res, {
    body: fs.readFileSync(file),
    type: contentType(file),
    headers: {
      'content-security-policy': "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:; frame-ancestors 'self'",
      'referrer-policy': 'no-referrer',
    },
  });
}
