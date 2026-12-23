// What the state says, shown on screens, on the boss wall and in the labels.
const base = (path) => String(path || '').split('/').pop();

export function screenFor(e, state, color, activity) {
  if (!e || e.status === 'off') return ['off', '', color];
  const asked = (state.questions || []).some((q) => !q.answer && q.employeeId === e.id);
  if (asked || e.status === 'asking' || e.status === 'waiting') return ['wait', '', color];
  if ((state.deliveries || []).some((d) => !d.decision && d.employeeId === e.id)) return ['ready', '', color];
  const mission = (state.missions || []).find((m) => m.id === e.missionId);
  if (e.status === 'working' || mission?.status === 'working') return ['work', activity || e.activity || mission?.title || '', color];
  return ['idle', '', color];
}

export function wallFor(state, queue) {
  const head = queue[0]?.items[0]
    || (state.deliveries || []).filter((d) => !d.decision).map((d) => ({ type: 'delivery', data: d }))[0]
    || (state.questions || []).filter((q) => !q.answer && q.level === 'boss').map((q) => ({ type: 'question', data: q }))[0];
  if (head?.type === 'delivery' && head.data) {
    const d = head.data;
    return { kind: 'delivery', title: d.title, summary: d.summary, files: (d.files || []).map((f) => base(f.path)) };
  }
  if (head?.type === 'question') {
    const who = (state.employees || []).find((e) => e.id === head.data.employeeId);
    return { kind: 'question', title: who?.name || '', text: head.data.text, options: head.data.options || [] };
  }
  const c = state.company || {};
  const done = (state.missions || []).filter((m) => m.status === 'approved').length;
  return {
    kind: 'company', name: c.name || '', stats: `★ ${c.level ?? 1}     ● ${c.coins ?? 0}     ✓ ${done}`,
    bars: (state.rooms || []).slice(0, 12).map((r) => Math.min(1, 0.2 + (state.employees || []).filter((e) => e.roomId === r.id).length / 9)),
  };
}

// Labels for one frame. `ctx`: { state, actors, queue, rooms, says, hovered, distance, now }
export function labelsFor(ctx) {
  const { state, actors, queue, rooms, says, hovered, distance, t } = ctx;
  const out = [];
  const roomColor = new Map(rooms.map((r) => [r.id, r.color]));
  const carried = new Map(queue.map((q, k) => [q.id, { ...q, k }]));
  const inQueue = new Set(queue.flatMap((q) => q.items.map((i) => i.data?.id)));
  const close = distance < 24, mid = distance < 44;
  for (const e of state.employees || []) {
    const a = actors.get(e.id);
    if (!a || a.mode === 'gone') continue;
    const seated = a.mode === 'place' && a.spot?.seat;
    const pos = { x: a.x, y: seated ? 1.58 : 1.82, z: a.z };
    const color = roomColor.get(e.roomId) || '#b08060';
    const hit = { type: 'employee', id: e.id };
    const over = hovered?.type === 'employee' && hovered.id === e.id;
    const bubble = (kind, priority, fields) => out.push({ key: `b:${e.id}`, kind, priority, pos, hit, star: e.isChief, ...fields });
    const carry = carried.get(e.id);
    // Above the head, at every zoom: who leads the room.
    if (e.isChief) out.push({ key: `c:${e.id}`, kind: 'chief', priority: 101, hit, pos: { x: a.x, y: seated ? 1.42 : 1.66, z: a.z } });
    const star = e.isChief;
    const question = (state.questions || []).find((q) => !q.answer && q.employeeId === e.id);
    const delivery = (state.deliveries || []).find((d) => !d.decision && d.employeeId === e.id);
    let spoke = true;
    if (carry) {
      // The chief speaks for the whole room, one bubble with a count.
      const item = carry.items[0];
      const more = carry.items.length > 1 ? ` +${carry.items.length - 1}` : '';
      const who = item.employee.id === e.id ? e.name : `${e.name} · ${item.employee.name}`;
      const line = { sub: who + more, queue: carry.k + 1, compact: carry.k > 0 && !over, open: over };
      if (item.type === 'question') bubble('boss', 100 - carry.k, { title: item.data.text, icon: '?', ...line });
      else bubble('ready', 100 - carry.k, { title: item.data?.title || item.employee.activity || '', icon: '✓', ...line });
    } else if (question && !inQueue.has(question.id)) bubble('ask', 70, { title: question.text, sub: close ? e.name : '', icon: '?' });
    else if (says.has(e.id)) bubble('say', over ? 82 : 42, { title: says.get(e.id).text });
    else if (delivery && !inQueue.has(delivery.id)) bubble('ready', 60, { title: delivery.title, icon: '✓' });
    else if (over && e.activity) bubble('say', 82, { title: e.activity });
    else spoke = false;
    if (over || (close && !(spoke && carry)) || (mid && e.isChief && !spoke)) {
      out.push({
        key: `n:${e.id}`, kind: 'name', priority: over ? 85 : e.isChief ? 30 : 20, hit, color,
        title: e.name, sub: over || distance < 13 ? e.title : '', star,
        pos: { x: a.x, y: seated ? 1.5 : 1.74, z: a.z },
      });
    }
  }
  if (distance > 17 && t) {
    if (ctx.lot) out.push({ key: 'lot', kind: 'lot', priority: 34, title: t('scene.lot'), hit: { type: 'lot' }, pos: { x: ctx.lot.x, y: 0.1, z: ctx.lot.z + 2.4 } });
    // What comes next, written on the place it will take.
    if (ctx.soon) out.push({ key: 'soon', kind: 'soon', priority: 32, title: t('scene.soon', { n: ctx.soon.level, what: t(`level.${ctx.soon.level}`) }), hit: { type: 'soon' }, pos: { x: ctx.soon.x, y: 0.4, z: ctx.soon.z } });
  }
  if (distance > 17) {
    for (const r of rooms) {
      if (r.name) out.push({ key: `r:${r.id}`, kind: 'room', priority: 35, title: r.name, color: r.color, pos: { x: r.x + r.w / 2, y: 0.1, z: r.z + r.d - 0.25 } });
    }
  }
  return out;
}
