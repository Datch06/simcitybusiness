// Where everything is: room slots, corridors, doors, desks and seats. Pure data, no rendering.

export const ROOM_W = 10;
export const ROOM_D = 8;
export const CORRIDOR = 2.4;
export const DOOR = 1.7;
// People and the things they use are drawn a size up: they must read from far away.
export const SCALE = 1.22;
// Worker seats face north-west so that their screens face the default camera.
export const DESK_YAW = -1.98;

// Stable slot order: the building grows without moving existing rooms.
const SLOTS = [[0, 0], [1, 0], [0, 1], [1, 1], [2, 0], [2, 1], [0, 2], [1, 2], [2, 2], [3, 0], [3, 1], [3, 2]];
export const MAX_DESKS = 12;
// Grass in front of the building, where the levels put a sign, a pond...
export const FRONT = 4.6;

export function buildPlan(state) {
  const source = (state.rooms || []).slice(0, SLOTS.length);
  const used = new Set();
  const free = () => { let i = 0; while (used.has(i)) i++; return i; };
  const rooms = source.map((r) => {
    let slot = Number.isInteger(r.slot) && r.slot >= 0 && r.slot < SLOTS.length && !used.has(r.slot) ? r.slot : free();
    used.add(slot);
    return { ...r, slot };
  });
  // The game always needs the boss office, even if the state has none yet.
  if (!rooms.some((r) => r.kind === 'boss') && rooms.length < SLOTS.length) {
    const slot = free(); used.add(slot);
    rooms.push({ id: '__boss', name: '', kind: 'boss', color: null, slot });
  }
  // The next free plot takes its place on the land before anything is built on it.
  const lot = free() < Math.min(state.company?.slots ?? 0, SLOTS.length) ? free() : null;
  let maxCol = 0, maxRow = 0;
  if (lot !== null) [maxCol, maxRow] = SLOTS[lot];
  for (const r of rooms) {
    const [col, row] = SLOTS[r.slot] || SLOTS[0];
    Object.assign(r, { col, row, x: col * ROOM_W, z: row * (ROOM_D + CORRIDOR), w: ROOM_W, d: ROOM_D });
    r.doorSide = row === 0 ? 's' : 'n';
    maxCol = Math.max(maxCol, col); maxRow = Math.max(maxRow, row);
  }
  const spine = maxRow >= 2 ? CORRIDOR : 0;
  const width = (maxCol + 1) * ROOM_W;
  const corridors = [{ x: -spine, z: ROOM_D, w: width + spine, d: CORRIDOR }];
  if (maxRow >= 2) {
    const z2 = 2 * ROOM_D + CORRIDOR;
    corridors.push({ x: -spine, z: z2, w: width + spine, d: CORRIDOR });
    corridors.push({ x: -spine, z: ROOM_D + CORRIDOR, w: spine, d: ROOM_D });
  }
  const depth = maxRow >= 1 ? (maxRow + 1) * ROOM_D + maxRow * CORRIDOR : ROOM_D + CORRIDOR;
  const empty = [];
  for (let col = 0; col <= maxCol; col++) for (let row = 0; row <= maxRow; row++) {
    if (!rooms.some((r) => r.col === col && r.row === row)) {
      const slot = SLOTS.findIndex(([c, r]) => c === col && r === row);
      empty.push({ slot, free: slot === lot, x: col * ROOM_W, z: row * (ROOM_D + CORRIDOR), w: ROOM_W, d: ROOM_D, col, row });
    }
  }
  const bounds = { minX: -spine, maxX: width, minZ: 0, maxZ: depth };
  return {
    rooms, corridors, empty, spine, maxRow, maxCol, bounds,
    // What the camera shows and the light covers.
    view: { ...bounds, maxZ: depth + FRONT - 1.6 },
    entrance: { x: width - 0.35, z: ROOM_D + CORRIDOR / 2 },
  };
}

// People per room, chief first, then by id so that desks never shuffle.
export function occupants(state, plan) {
  const map = new Map(plan.rooms.map((r) => [r.id, []]));
  const homeless = [];
  for (const e of state.employees || []) (map.get(e.roomId) || homeless).push(e);
  const offices = plan.rooms.filter((r) => r.kind === 'office');
  for (const e of homeless) if (plan.rooms.length) map.get((offices[0] || plan.rooms[0]).id).push(e);
  for (const list of map.values()) {
    list.sort((a, b) => (b.isChief ? 1 : 0) - (a.isChief ? 1 : 0) || String(a.id).localeCompare(String(b.id), 'en', { numeric: true }));
  }
  return map;
}

// Desk positions (room-local) for an office-like room holding `count` people.
export function deskGrid(count) {
  const n = Math.min(MAX_DESKS, Math.max(4, count));
  const rows = n > 8 ? [2.05, 4.1, 6.15] : [2.45, 5.25];
  const cols = [1.55, 3.85, 6.15, 8.45];
  const out = [];
  // Fill the front row of each column pair first so that small teams stay together.
  const order = n > 8 ? null : [[0, 0], [1, 0], [0, 1], [1, 1], [2, 0], [2, 1], [3, 0], [3, 1]];
  if (order) for (const [c, r] of order.slice(0, n)) out.push([cols[c], rows[r]]);
  else for (let i = 0; i < n; i++) out.push([cols[i % 4], rows[Math.floor(i / 4)]]);
  return out;
}
