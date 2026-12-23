// Who is under the pointer. A person is a segment from feet to head, measured on screen, with a
// minimum reach so that a tiny figure stays easy to hit. Pure numbers.
export const REACH = { mouse: 14, touch: 22 };

export function distanceToSegment(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}

// people: [{ id, feet: [x, y], head: [x, y], width }] in pixels. The nearest one within reach wins.
export function nearest(x, y, people, reach) {
  let best = null, bestD = Infinity;
  for (const p of people) {
    const d = distanceToSegment(x, y, p.feet, p.head);
    if (d <= Math.max(reach, p.width) && d < bestD) { best = p; bestD = d; }
  }
  return best;
}
