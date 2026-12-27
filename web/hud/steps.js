// The questions the reception asks, in this order, and where each one stands. A list written here: no AI, no key needed.
export const STEPS = [
  { id: 'mode' }, { id: 'name' }, { id: 'key' }, { id: 'folders' }, { id: 'cap' },
  // Places kept for what does not exist yet. Nothing of them is shown.
  { id: 'messages', later: true }, { id: 'video', later: true }, { id: 'browser', later: true },
];
export const QUESTIONS = STEPS.filter((step) => !step.later).map((step) => step.id);

export const KEY_PAUSES = ['key_refused', 'key_unsafe', 'key_invalid'];

const done = (why) => ({ status: 'done', why });
const todo = (why) => ({ status: 'todo', why });
const blocked = (why) => ({ status: 'blocked', why });

// here: what this edition and this computer can do { realWork, keys, keyFromEnv }.
// -> { status: 'done'|'todo'|'blocked', why?: the name of the text that says it }
export function stepState(id, state, here) {
  const { engine, setup } = state.settings;
  const answered = Boolean(setup?.answered.includes(id));
  const plain = answered ? done() : todo();
  switch (id) {
    case 'mode':
      if (!here.realWork) return blocked('guide.why.page');
      if (engine === 'api') return done('guide.is.api');
      if (setup?.real) return todo('guide.is.wanted');
      return answered ? done('guide.is.demo') : todo('guide.is.choice');
    case 'key':
      if (!here.keys) return blocked('guide.why.noKeyHere');
      if (here.keyFromEnv && !state.apiKeyPresent) return blocked('guide.why.badEnv');
      if (KEY_PAUSES.includes(state.pause?.reason)) return todo('guide.is.refused');
      return state.apiKeyPresent ? done(here.keyFromEnv ? 'guide.is.env' : undefined) : todo();
    case 'folders':
      if (!state.folders) return blocked('guide.why.noFolders');
      if (state.folders.some((folder) => folder.denied)) return blocked('guide.why.denied');
      if (state.folders.length) return done();
      if (answered) return done('guide.is.nothing');
      return todo(engine === 'api' ? undefined : 'guide.is.realFirst');
    case 'cap':
      return here.realWork ? plain : blocked('guide.why.page');
    default:
      return plain;
  }
}
