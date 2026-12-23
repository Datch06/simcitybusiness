import fs from 'node:fs';
import { createMission } from './core/commands-missions.js';
import { changeSettings, foundCompany } from './core/commands-world.js';

const load = (locale) => JSON.parse(fs.readFileSync(new URL(`./engines/demo/${locale}.json`, import.meta.url), 'utf8'));

// First launch of the demo: a company already at work, with a writer and a seat left free,
// so that the first job given by a newcomer starts at once.
export function prepareDemo(company, locale) {
  if (company.state.company) return;
  const { starter } = load(locale);
  foundCompany(company, { name: starter.company, locale });
  changeSettings(company, { concurrency: 3 });
  for (const mission of starter.missions) createMission(company, mission);
}
