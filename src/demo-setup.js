import fs from 'node:fs';
import { createMission } from './core/commands-missions.js';
import { changeSettings, foundCompany } from './core/commands-world.js';
import { starters } from './engines/demo/pieces.js';

const load = (locale) => JSON.parse(fs.readFileSync(new URL(`./engines/demo/${locale}.json`, import.meta.url), 'utf8'));

// First launch of the demo: a company already at work, with a writer and a seat left free,
// so that the first job given by a newcomer starts at once.
export function prepareDemo(company, locale) {
  if (company.state.company) return;
  const { starter } = load(locale);
  foundCompany(company, { name: starter.company, locale });
  // The daily limit protects a real budget. Here nothing is spent: it must not end the first visit.
  changeSettings(company, { concurrency: 3, energyMax: 100 });
  // "start": not asked for by the player, so it does not count as a job they gave.
  for (const { title, brief, roleId } of starters(locale)) {
    const who = company.state.employees.find((e) => e.roleId === roleId);
    createMission(company, { title, brief, employeeId: who.id }, 'start');
  }
}
