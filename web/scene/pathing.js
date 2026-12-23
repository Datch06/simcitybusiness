// Grid A* over the floor: through doors and corridors, never through walls or furniture.
const CELL = 0.16;
const RADIUS = 0.14;

export function createNav(plan, obstacles) {
  const { minX, maxX, minZ, maxZ } = plan.bounds;
  const cols = Math.ceil((maxX - minX) / CELL), rows = Math.ceil((maxZ - minZ) / CELL);
  const free = new Uint8Array(cols * rows);
  const areas = [...plan.rooms, ...plan.corridors];
  for (const a of areas) {
    const c0 = Math.max(0, Math.round((a.x - minX) / CELL)), c1 = Math.min(cols, Math.round((a.x + a.w - minX) / CELL));
    const r0 = Math.max(0, Math.round((a.z - minZ) / CELL)), r1 = Math.min(rows, Math.round((a.z + a.d - minZ) / CELL));
    for (let r = r0; r < r1; r++) free.fill(1, r * cols + c0, r * cols + c1);
  }
  for (const o of obstacles) {
    const hw = o.hw + RADIUS, hd = o.hd + RADIUS, reach = Math.hypot(hw, hd);
    const cos = Math.cos(o.yaw), sin = Math.sin(o.yaw);
    for (let r = Math.max(0, Math.floor((o.z - reach - minZ) / CELL)); r <= Math.min(rows - 1, (o.z + reach - minZ) / CELL); r++) {
      for (let c = Math.max(0, Math.floor((o.x - reach - minX) / CELL)); c <= Math.min(cols - 1, (o.x + reach - minX) / CELL); c++) {
        const dx = minX + (c + 0.5) * CELL - o.x, dz = minZ + (r + 0.5) * CELL - o.z;
        if (Math.abs(dx * cos - dz * sin) < hw && Math.abs(dx * sin + dz * cos) < hd) free[r * cols + c] = 0;
      }
    }
  }

  const cellOf = (x, z) => [Math.min(cols - 1, Math.max(0, Math.floor((x - minX) / CELL))), Math.min(rows - 1, Math.max(0, Math.floor((z - minZ) / CELL)))];
  const pointOf = (i) => [minX + ((i % cols) + 0.5) * CELL, minZ + (Math.floor(i / cols) + 0.5) * CELL];
  const walkable = (x, z) => {
    if (x < minX || x >= maxX || z < minZ || z >= maxZ) return false;
    const [c, r] = cellOf(x, z);
    return free[r * cols + c] === 1;
  };

  function nearest(x, z) {
    const [c, r] = cellOf(x, z);
    for (let ring = 0; ring < 24; ring++) {
      let best = -1, bestD = Infinity;
      for (let dr = -ring; dr <= ring; dr++) for (let dc = -ring; dc <= ring; dc++) {
        if (Math.max(Math.abs(dr), Math.abs(dc)) !== ring) continue;
        const cc = c + dc, rr = r + dr;
        if (cc < 0 || rr < 0 || cc >= cols || rr >= rows || !free[rr * cols + cc]) continue;
        const d = (minX + (cc + 0.5) * CELL - x) ** 2 + (minZ + (rr + 0.5) * CELL - z) ** 2;
        if (d < bestD) { bestD = d; best = rr * cols + cc; }
      }
      if (best >= 0) return best;
    }
    return r * cols + c;
  }

  function clear(a, b) {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (CELL * 0.5));
    for (let i = 1; i < n; i++) if (!walkable(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false;
    return true;
  }

  const g = new Float32Array(cols * rows), from = new Int32Array(cols * rows), seen = new Uint32Array(cols * rows), done = new Uint32Array(cols * rows);
  let stamp = 0;

  function astar(start, goal) {
    stamp++;
    const heap = [[0, start]];
    g[start] = 0; seen[start] = stamp; from[start] = -1;
    const gc = goal % cols, gr = Math.floor(goal / cols);
    const push = (item) => {
      let i = heap.push(item) - 1;
      while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= item[0]) break; heap[i] = heap[p]; i = p; }
      heap[i] = item;
    };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        let i = 0;
        for (;;) {
          let k = i * 2 + 1;
          if (k >= heap.length) break;
          if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++;
          if (heap[k][0] >= last[0]) break;
          heap[i] = heap[k]; i = k;
        }
        heap[i] = last;
      }
      return top;
    };
    while (heap.length) {
      const [, cur] = pop();
      if (cur === goal) return true;
      if (done[cur] === stamp) continue;
      done[cur] = stamp;
      const c = cur % cols, r = Math.floor(cur / cols);
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const cc = c + dc, rr = r + dr;
        if ((!dr && !dc) || cc < 0 || rr < 0 || cc >= cols || rr >= rows) continue;
        const next = rr * cols + cc;
        if (!free[next] || done[next] === stamp) continue;
        if (dr && dc && (!free[r * cols + cc] || !free[rr * cols + c])) continue;
        const cost = g[cur] + (dr && dc ? 1.414 : 1);
        if (seen[next] === stamp && g[next] <= cost) continue;
        seen[next] = stamp; g[next] = cost; from[next] = cur;
        const hx = Math.abs(cc - gc), hz = Math.abs(rr - gr);
        push([cost + Math.max(hx, hz) + 0.414 * Math.min(hx, hz), next]);
      }
    }
    return false;
  }

  // Waypoints (excluding the start), pulled tight around corners.
  function find(x, z, tx, tz) {
    const start = nearest(x, z), goal = nearest(tx, tz);
    if (!astar(start, goal)) return [[tx, tz]];
    const raw = [];
    for (let i = goal; i >= 0; i = from[i]) raw.push(pointOf(i));
    raw.reverse();
    raw[0] = [x, z];
    raw[raw.length - 1] = walkable(tx, tz) ? [tx, tz] : pointOf(goal);
    const out = [];
    let anchor = 0;
    for (let i = 2; i < raw.length; i++) if (!clear(raw[anchor], raw[i])) { out.push(raw[i - 1]); anchor = i - 1; }
    out.push(raw[raw.length - 1]);
    return out;
  }

  return { find, walkable, nearest: (x, z) => pointOf(nearest(x, z)) };
}
