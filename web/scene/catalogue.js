// The decor items of the shop, and how they are laid into a room.
import { placer } from './geom.js';
import { hash, rng } from './palette.js';
import * as I from './decor-items.js';

const item = (id, w, d, h, build, extra = {}) => ({ id, name: `decor.${id}`, size: [w, d], height: h, builder: build, ...extra });

export const CATALOGUE = [
  item('monstera', 0.6, 0.6, 1.0, I.monstera),
  item('cactus', 0.5, 0.4, 0.9, I.cactus),
  item('palm', 0.8, 0.8, 1.35, I.palm),
  item('bonsai', 0.62, 0.38, 0.8, I.bonsai),
  item('flowers', 0.84, 0.3, 0.55, I.flowers),
  item('arcade', 0.72, 0.7, 1.55, I.arcade),
  item('aquarium', 1.32, 0.48, 1.05, I.aquarium, { fish: true }),
  item('ping_pong', 2.25, 1.35, 0.7, I.pingPong),
  item('foosball', 1.4, 1.1, 0.85, I.foosball),
  item('neon_sign', 1.02, 0.2, 1.5, I.neonSign, { glows: true }),
  item('poster_waves', 0.92, 0.1, 1.4, I.posterWaves, { wall: true }),
  item('poster_suns', 0.92, 0.1, 1.4, I.posterSuns, { wall: true }),
  item('rug_round', 2.2, 2.2, 0.05, I.rugRound, { flat: true }),
  item('rug_stripes', 2.2, 1.4, 0.05, I.rugStripes, { flat: true }),
  item('sofa', 1.84, 0.72, 0.65, I.couch),
  item('bean_bag', 0.86, 0.86, 0.5, I.beanBag),
  item('bookcase', 1.32, 0.36, 1.3, I.bookcase),
  item('design_lamp', 0.46, 0.46, 1.55, I.designLamp, { glows: true }),
  item('globe', 0.56, 0.56, 0.95, I.globe),
  item('water_cooler', 0.4, 0.38, 1.17, I.waterCooler),
  item('whiteboard', 1.52, 0.44, 1.42, I.whiteboard),
  item('guitar', 0.44, 0.32, 1.3, I.guitar),
  item('vending', 0.84, 0.64, 1.42, I.vending),
  item('piano', 1.6, 1.1, 1.05, I.piano),
  item('telescope', 0.7, 0.7, 1.4, I.telescope),
  item('jukebox', 0.86, 0.56, 1.32, I.jukebox, { glows: true }),
  item('trophy', 0.56, 0.56, 1.25, I.trophy),
  item('cat', 0.5, 0.5, 0.45, null, { cat: true }),
];

export const decorById = new Map(CATALOGUE.map((c) => [c.id, c]));

const overlaps = (obstacles, x, z, hw, hd) => obstacles.some((o) => {
  const c = Math.abs(Math.cos(o.yaw)), s = Math.abs(Math.sin(o.yaw));
  return Math.abs(o.x - x) < hw + o.hw * c + o.hd * s + 0.02 && Math.abs(o.z - z) < hd + o.hw * s + o.hd * c + 0.02;
});

// state.decor positions are metres from the room centre, r is a rotation in radians.
export function placeDecor(B, out, plan, decor) {
  for (const d of decor) {
    const def = decorById.get(d.itemId);
    const room = plan.rooms.find((r) => r.id === d.roomId);
    if (!def || !room) continue;
    const rand = rng(hash(d.id));
    const yaw = def.wall ? 0 : Number(d.r) || 0;
    const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw));
    const hw = (def.size[0] * c + def.size[1] * s) / 2, hd = (def.size[0] * s + def.size[1] * c) / 2;
    const clampX = (v) => Math.min(room.x + room.w - hw - 0.2, Math.max(room.x + hw + 0.2, v));
    const clampZ = (v) => Math.min(room.z + room.d - hd - 0.2, Math.max(room.z + hd + 0.2, v));
    let x = clampX(room.x + room.w / 2 + (Number(d.x) || 0));
    let z = clampZ(room.z + room.d / 2 + (Number(d.z) || 0));
    if (def.wall) z = room.z + 0.18;
    else if (!def.flat && !def.cat) {
      // Slide to the nearest free spot, so that decor never sits inside furniture.
      const [ox, oz] = [x, z];
      search: for (let ring = 0; ring < 40; ring++) for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2, tx = clampX(ox + Math.cos(a) * ring * 0.2), tz = clampZ(oz + Math.sin(a) * ring * 0.2);
        const inDoor = Math.abs(tx - (room.x + room.w / 2)) < hw + 1 && Math.abs(tz - (room.doorSide === 'n' ? room.z : room.z + room.d)) < hd + 0.8;
        if (!inDoor && !overlaps(out.obstacles, tx, tz, hw, hd)) { x = tx; z = tz; break search; }
      }
    }
    if (def.builder) {
      def.builder(placer(def.flat ? B.flat : B.solid, x, z, yaw), rand, placer(B.glow, x, z, yaw), placer(B.glass, x, z, yaw));
      if (!def.flat && !def.wall) { B.obstacle(x, z, def.size[0] / 2, def.size[1] / 2, yaw); B.blob(x, z, def.size[0] + 0.35, def.size[1] + 0.35, yaw); }
      if (def.glows) B.pool(x, z + 0.3, 2.2);
    }
    if (def.fish) out.animated.push({ type: 'fish', id: d.id, x, z, yaw });
    if (def.cat) out.animated.push({ type: 'cat', id: d.id, x, z, room });
    out.decor.push({ id: d.id, x, z, hw: def.flat ? hw * 0.8 : hw, hd: def.wall ? 0.15 : def.flat ? hd * 0.8 : hd, h: def.height });
  }
}
