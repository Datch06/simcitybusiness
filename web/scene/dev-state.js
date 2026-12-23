// Fixture states for the harness. Invented company, invented people.
const NAMES = ['Ada', 'Milo', 'Noor', 'Ivo', 'Lena', 'Tariq', 'June', 'Pablo', 'Yuki', 'Sami', 'Iris', 'Bruno', 'Zoé', 'Kofi', 'Maya', 'Elio', 'Nina', 'Ravi', 'Olga', 'Teo',
  'Amal', 'Hugo', 'Wen', 'Carla', 'Dario', 'Freya', 'Jonas', 'Leila', 'Marek', 'Pia', 'Ruben', 'Sofia', 'Timo', 'Uma', 'Vera', 'Wim', 'Xavi', 'Yara', 'Zeno', 'Bea',
  'Cyril', 'Dana', 'Emil', 'Fay', 'Gus', 'Hana', 'Igor', 'Jade', 'Kurt', 'Lou', 'Mina', 'Nils', 'Oda', 'Per', 'Rosa', 'Sven', 'Tess', 'Ugo', 'Vito', 'Willa'];
const TITLES = ['Writer', 'Designer', 'Analyst', 'Researcher', 'Editor', 'Developer', 'Planner'];
const DOING = ['Drafting the spring newsletter', 'Comparing three suppliers', 'Sketching the landing page', 'Reading customer notes', 'Checking the numbers twice', 'Writing five headlines', 'Planning next week'];

const person = (i, roomId, isChief, extra = {}) => ({
  id: `e${i}`, name: NAMES[(i - 1) % NAMES.length], roleId: 'role', title: isChief ? 'Lead' : TITLES[i % TITLES.length], roomId, isChief,
  look: { seed: 1000 + i * 37 }, xp: 0, level: 1, trust: 50, status: 'idle', missionId: null, activity: DOING[i % DOING.length], ...extra,
});

const base = () => ({
  seq: 1,
  company: { name: 'Little Lighthouse Co.', locale: 'en', level: 3, coins: 240, xp: 320, day: 3 },
  settings: {}, missions: [], questions: [], deliveries: [], rules: [], decor: [],
});

export function small() {
  const rooms = [
    { id: 'boss', name: 'Your office', kind: 'boss', color: '#c2703f', slot: 0 },
    { id: 'words', name: 'Words', kind: 'office', color: '#3f8f8a', slot: 1 },
    { id: 'studio', name: 'Studio', kind: 'office', color: '#d9684e', slot: 2 },
  ];
  const employees = [
    person(1, 'words', true), person(2, 'words', false), person(3, 'words', false), person(4, 'words', false), person(5, 'words', false),
    person(6, 'studio', true), person(7, 'studio', false), person(8, 'studio', false), person(9, 'studio', false),
  ];
  for (const i of [1, 2, 3, 6, 7, 8]) Object.assign(employees[i], { status: 'working', missionId: `m${i}` });
  return { ...base(), rooms, employees };
}

export function big() {
  const kinds = ['boss', 'office', 'office', 'office', 'office', 'lounge', 'office', 'office', 'meeting', 'office', 'office', 'reception'];
  const names = ['Your office', 'Words', 'Studio', 'Numbers', 'Support', 'Lounge', 'Research', 'Growth', 'Meeting room', 'Product', 'Press', 'Reception'];
  const colors = ['#c2703f', '#3f8f8a', '#d9684e', '#6b7fb5', '#c99a35', '#8c5a72', '#6f9a58', '#b8574f', '#4f86a8', '#9a7bb8', '#d08a3e', '#5e9c84'];
  const rooms = kinds.map((kind, slot) => ({ id: `r${slot}`, name: names[slot], kind, color: colors[slot], slot }));
  const offices = rooms.filter((r) => r.kind === 'office');
  const employees = [];
  for (let i = 1; i <= 60; i++) {
    const room = i === 60 ? rooms[11] : offices[(i - 1) % offices.length];
    const chief = i <= offices.length;
    const roll = (i * 17) % 10;
    employees.push(person(i, room.id, chief, roll < 6 ? { status: 'working', missionId: `m${i}` } : {}));
  }
  const state = { ...base(), rooms, employees };
  const ask = (e, level, text) => {
    state.questions.push({ id: `q${e}`, employeeId: `e${e}`, missionId: `m${e}`, text, options: ['Yes', 'Later'], level, answer: null, askedAt: e });
    employees[e - 1].status = 'asking';
  };
  ask(12, 'boss', 'Can we raise the price of the yearly plan?');
  ask(14, 'boss', 'Which of the two covers do you prefer?');
  ask(23, 'chief', 'Short or long version?');
  ask(31, 'chief', 'Do we keep the old logo here?');
  state.deliveries.push({ id: 'd1', employeeId: 'e21', missionId: 'm21', title: 'Autumn catalogue', summary: 'Twelve pages, two cover options and a price list.', files: [{ path: 'catalogue.html' }, { path: 'covers.png' }], decision: null, submittedAt: 30 });
  return state;
}

export const DECOR = ['monstera', 'cactus', 'palm', 'bonsai', 'flowers', 'arcade', 'aquarium', 'ping_pong', 'foosball', 'neon_sign', 'poster_waves', 'poster_suns',
  'rug_round', 'rug_stripes', 'sofa', 'bean_bag', 'bookcase', 'design_lamp', 'globe', 'water_cooler', 'whiteboard', 'guitar', 'vending', 'cat'];

// Spreads the whole catalogue over the rooms.
export function withDecor(state) {
  const rooms = state.rooms;
  const spots = [[-3, 2.6], [3, 2.6], [0, 2.8], [-4, 0], [4, 0.6], [1.5, -3], [-1.5, -3], [0, 0]];
  const decor = DECOR.map((itemId, i) => {
    const [x, z] = spots[(i + Math.floor(i / rooms.length)) % spots.length];
    return { id: `d${i}`, itemId, roomId: rooms[i % rooms.length].id, x, z, r: itemId.startsWith('poster') ? 0 : ((i % 3) - 1) * 0.3 };
  });
  decor.push({ id: 'cat2', itemId: 'cat', roomId: rooms[1].id, x: 0, z: 1, r: 0 });
  return { ...state, decor };
}

// The scripted day: each step is [delay in seconds, label, change(state) -> events for the scene].
export const DAY = [
  [1, 'A mission lands', (s) => { for (const e of s.employees) Object.assign(e, { status: 'idle', missionId: null }); s.missions.push({ id: 'mA', title: 'Write the launch page', status: 'queued', employeeId: 'e3' }); }],
  [3, 'Work starts', (s) => { for (const id of ['e2', 'e3', 'e5', 'e7', 'e8']) Object.assign(s.employees.find((e) => e.id === id), { status: 'working', missionId: id === 'e3' ? 'mA' : `m-${id}` }); s.missions[0].status = 'working'; return { activity: ['e3', 'Writing the launch page'] }; }],
  [8, 'A question for the chief', (s) => { s.questions.push({ id: 'qA', employeeId: 'e3', text: 'Should the page talk about the price?', level: 'chief', answer: null, askedAt: 1, options: [] }); s.employees[2].status = 'asking'; }],
  [12, 'The chief takes it to you', (s) => { s.questions[0].level = 'boss'; s.questions[0].options = ['Show it', 'Hide it']; s.employees[2].status = 'waiting'; }],
  [14, 'You answer', (s) => { s.questions[0].answer = { by: 'boss', text: 'Show it' }; s.employees[2].status = 'working'; return { activity: ['e3', 'Adding the price block'] }; }],
  [10, 'Delivery', (s) => { s.deliveries.push({ id: 'dA', employeeId: 'e3', missionId: 'mA', title: 'Launch page, first version', summary: 'One page with the story, three reasons and the price.', files: [{ path: 'page.html' }, { path: 'notes.md' }], decision: null, submittedAt: 2 }); s.employees[2].status = 'presenting'; s.missions[0].status = 'review'; }],
  [14, 'Approved', (s) => { s.deliveries[0].decision = 'approve'; s.employees[2].status = 'celebrating'; s.missions[0].status = 'approved'; s.company.coins += 22; return { celebrate: ['e3', { coins: 22, xp: 30 }] }; }],
  [5, 'Back to calm', (s) => { for (const e of s.employees) Object.assign(e, { status: 'idle', missionId: null }); }],
];
