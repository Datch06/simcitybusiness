import demo from './demo.js';
import api from './api/index.js';
import { GameError } from '../core/errors.js';

const engines = new Map([[demo.id, demo], [api.id, api]]);

export const ENGINE_IDS = [...engines.keys()];

export function getEngine(id) {
  const engine = engines.get(id);
  if (!engine) throw new GameError('engine_unavailable', `The engine "${id}" is not available.`, 409);
  return engine;
}
