// Turns the state into goals: who is where, doing what. Every movement has a cause in the state.
import { stand } from './interiors.js';

const TIME = (item) => item.askedAt ?? item.submittedAt ?? 0;

export function createDirector() {
  let state = null, world = null, plan = null, people = null;
  const idle = new Map();

  const spotTaken = (key, me) => [...idle].some(([id, v]) => id !== me && v.spot?.key === key);
  const freeOf = (list, me) => list.filter((s) => !spotTaken(s.key, me));

  function homeOf(e) {
    const list = people.get(e.roomId) || [];
    const index = list.findIndex((p) => p.id === e.id);
    const desk = world.desks.find((d) => d.roomId === e.roomId && d.index === index);
    if (desk) return { spot: desk.spot, desk };
    const extra = [...world.meetingSeats, ...world.sofas];
    const all = [...people.values()].flat().filter((p) => {
      const i = people.get(p.roomId)?.indexOf(p) ?? -1;
      return !world.desks.some((d) => d.roomId === p.roomId && d.index === i);
    });
    const n = Math.max(0, all.findIndex((p) => p.id === e.id));
    const spot = extra[n] || stand(`extra:${n}`, plan.entrance.x - 4 - (n % 8) * 0.6, plan.entrance.z + (n % 2 ? 0.45 : -0.45), Math.PI);
    return { spot, desk: null };
  }

  // Calm life when there is nothing to do: desk, coffee, sofa, a chat.
  function idleGoal(e, home, now, rand) {
    let cur = idle.get(e.id);
    const valid = cur && now < cur.until;
    if (!valid) {
      const roll = rand();
      let kind = 'desk', spot = home.spot;
      const options = roll < 0.22 ? ['coffee', world.coffee] : roll < 0.36 ? ['sofa', world.sofas] : roll < 0.48 ? ['chat', world.chats] : null;
      if (options) {
        const free = freeOf(options[1], e.id);
        if (free.length) { kind = options[0]; spot = free[Math.floor(rand() * free.length)]; }
      }
      // At first sight of the office, spread the timers so that people do not all move together.
      cur = { kind, spot, until: now + (cur ? 18 + rand() * 30 : 6 + rand() * 40) };
      idle.set(e.id, cur);
    }
    if (cur.kind === 'coffee') return { spot: cur.spot, action: 'drink' };
    if (cur.kind === 'sofa') return { spot: cur.spot, action: 'relax', pulse: ['talk', 11, 0.3] };
    if (cur.kind === 'chat') return { spot: cur.spot, action: 'listen', pulse: ['talk', 7, 0.45] };
    return { spot: home.spot, action: home.spot.seat ? 'relax' : 'idle', pulse: home.spot.seat ? ['drink', 23, 0.3] : null };
  }

  function facts() {
    const open = (state.questions || []).filter((q) => !q.answer);
    const pending = (state.deliveries || []).filter((d) => !d.decision);
    const by = (list, id) => list.filter((x) => x.employeeId === id);
    return new Map((state.employees || []).map((e) => {
      const qs = by(open, e.id);
      const boss = qs.filter((q) => q.level === 'boss'), chief = qs.filter((q) => q.level !== 'boss');
      const deliveries = by(pending, e.id);
      const items = [...boss.map((q) => ({ type: 'question', data: q, employee: e })), ...deliveries.map((d) => ({ type: 'delivery', data: d, employee: e }))];
      if (e.status === 'presenting' && !deliveries.length) items.push({ type: 'delivery', data: null, employee: e });
      return [e.id, { e, boss, chief, deliveries, items }];
    }));
  }

  // The queue in front of the boss: one chief per room carries everything the room needs.
  function queueFrom(info) {
    const carriers = new Map();
    const chiefs = new Map((state.employees || []).filter((e) => e.isChief && e.status !== 'off').map((e) => [e.roomId, e]));
    for (const f of info.values()) {
      if (!f.items.length) continue;
      const carrier = chiefs.get(f.e.roomId) || f.e;
      if (!carriers.has(carrier.id)) carriers.set(carrier.id, []);
      carriers.get(carrier.id).push(...f.items);
    }
    const order = [...carriers].map(([id, items]) => {
      items.sort((x, y) => String(TIME(x.data || {})).localeCompare(String(TIME(y.data || {})), 'en', { numeric: true }));
      return { id, items, since: String(TIME(items[0].data || {})) };
    });
    order.sort((x, y) => x.since.localeCompare(y.since, 'en', { numeric: true }) || String(x.id).localeCompare(String(y.id)));
    return { order, chiefs };
  }

  function goals(now, actors) {
    const info = facts();
    const { order, chiefs } = queueFrom(info);
    const out = new Map();
    const eyesOf = (id) => () => { const a = actors.get(id); return a && a.mode !== 'gone' ? a : null; };

    order.forEach((entry, k) => {
      const spot = world.queue[Math.min(k, world.queue.length - 1)];
      if (!spot) return;
      const head = k === 0;
      const delivery = entry.items.some((i) => i.type === 'delivery');
      out.set(entry.id, {
        spot, sheet: true, hurry: true,
        action: head ? (delivery ? 'present' : 'raise') : 'hold',
        pulse: head ? [delivery ? 'talk' : 'present', 6, 0.4] : null,
      });
    });

    let visitors = new Map();
    for (const f of info.values()) {
      const { e } = f;
      if (out.has(e.id)) continue;
      const home = homeOf(e);
      if (e.status === 'off') { out.set(e.id, { spot: stand('door', plan.entrance.x, plan.entrance.z, Math.PI / 2), action: 'idle', gone: true }); continue; }
      const chief = chiefs.get(e.roomId);
      if (f.chief.length && chief && chief.id !== e.id && !order.some((o) => o.id === chief.id)) {
        const list = visitors.get(chief.id) || [];
        const spots = world.visits.filter((v) => v.roomId === e.roomId);
        const spot = spots[list.length];
        if (spot) {
          list.push(e.id); visitors.set(chief.id, list);
          out.set(e.id, { spot, action: 'talk', pulse: ['raise', 6, 0.45], lookAt: eyesOf(chief.id) });
          continue;
        }
      }
      const seated = home.spot.seat;
      let goal;
      if (f.chief.length || f.boss.length || e.status === 'asking' || e.status === 'waiting') goal = { spot: home.spot, action: seated ? 'relax' : 'idle', pulse: ['raise', 7, 0.5] };
      else if (e.status === 'working' || (e.status === 'walking' && e.missionId)) goal = { spot: home.spot, action: seated && home.desk ? 'type' : 'talk' };
      else if (e.status === 'celebrating') goal = { spot: home.spot, action: 'celebrate' };
      else if (e.status === 'presenting' || f.deliveries.length) goal = { spot: home.spot, action: 'ready' };
      else goal = idleGoal(e, home, now, actors.get(e.id).rand);
      if (e.status !== 'idle') idle.delete(e.id);
      out.set(e.id, goal);
    }
    // A chief with visitors turns to them and listens.
    for (const [chiefId, list] of visitors) {
      const goal = out.get(chiefId);
      if (!goal || goal.gone) continue;
      // They go back to their desk to receive the visitor.
      const home = homeOf(state.employees.find((e) => e.id === chiefId));
      idle.delete(chiefId);
      Object.assign(goal, { spot: home.spot, action: 'listen', pulse: ['talk', 8, 0.35], lookAt: eyesOf(list[0]) });
    }
    return { goals: out, queue: order };
  }

  return {
    set(nextState, nextWorld, nextPlan, nextPeople) {
      if (nextWorld !== world) idle.clear();
      state = nextState; world = nextWorld; plan = nextPlan; people = nextPeople;
    },
    goals,
    homeOf: (e) => homeOf(e),
  };
}
