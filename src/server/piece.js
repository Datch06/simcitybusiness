// One file of a finished piece, sent as is and shut in: no script, no form, no link to this page.
// The game shows it in its own way (web/hud/piece.js). Opened by its address, a web page or a drawing is only text:
// a browser would contact the sites it names before showing it.
import fs from 'node:fs';
import { pieceDir } from '../core/delivery.js';
import { contentType, resolveInside, send } from './static.js';

export const FILE_ROUTE = /^\/api\/deliveries\/([\w-]+)\/file$/;

export function serveDeliveryFile(req, res, company, id, relative) {
  const file = resolveInside(pieceDir(company, id, relative), relative);
  const type = contentType(file);
  return send(req, res, {
    body: fs.readFileSync(file),
    type: /^(text\/html|image\/svg)/.test(type) ? 'text/plain; charset=utf-8' : type,
    headers: {
      'content-security-policy': "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:; frame-ancestors 'self'",
      'referrer-policy': 'no-referrer',
    },
  });
}
