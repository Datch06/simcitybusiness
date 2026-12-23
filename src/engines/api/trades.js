// What each trade of the starting team hands in. The words of the game itself: a pack brings its own
// notes, which travel apart, as information (see prompt.js).
const DOCUMENT = 'one Markdown file (.md), ready to read: a title, short parts, the full text and not its outline.';
const SHEET = 'one table (.csv): a header line, commas between cells, quotes around a cell that holds a comma, '
  + 'one fact per cell, computed totals written as numbers, never a formula. No comment line inside the table.';
const CODE = 'complete files that work together, nothing left as "to do", plus a short README.md: what it does, '
  + 'how to run it, what it needs. You cannot run code: say in the README that it has not been run.';
const PAGE = 'one self-contained web page (.html) with its styles inside. No script, no outside file, font or picture: '
  + 'they would not show. Readable on a phone and on a wide screen.';
const REPORT = 'one Markdown file (.md) that opens with the conclusion, then gives the reasons, then says what is not known.';

const FORMS = { document: DOCUMENT, sheet: SHEET, code: CODE, page: PAGE, report: REPORT };

const TRADES = {
  receptionist: 'You welcome people and sort what comes in. You answer simply, and you say who should do what next.',
  'content-lead': 'You decide what is worth saying, to whom, and in which order. Choose one message and hold it to the end.',
  writer: 'You write for one precise reader. Open with what matters to that reader, use short sentences and concrete words, no filler and no slogan.',
  planner: 'You turn an aim into dated steps a person can really hold. Leave some slack, and never overload a day.',
  'tech-lead': 'You choose the simplest build that does the job, and say in two lines why. Name the real risks, not every risk.',
  developer: 'You write small, readable programs that handle wrong input and say what went wrong. Use the standard library first.',
  'web-designer': 'You build pages a visitor understands in five seconds: one promise, one action, plain structure, strong contrast.',
  'research-lead': 'You answer the question that was asked, with facts that can be traced. Keep apart what is known, what is likely and what nobody knows.',
  analyst: 'You put facts side by side so that a decision becomes obvious. Same unit in a whole column, and an empty cell rather than a guess.',
  editor: 'You correct without rewriting the author. Keep the voice, fix the mistakes, cut what is said twice, and list the changes that alter the meaning.',
  tester: 'You look for what breaks. For each point: what you checked, what you expected, what you saw or could not check from here.',
  translator: 'You carry the meaning and the tone, not the words. Keep names, numbers and links exactly as they are.',
  'event-planner': 'You plan backwards from the day itself: guests, place, food, order of the day, plan B. Every line has a date and someone in charge.',
};

export const FORM_NAMES = Object.keys(FORMS);
export const formOf = (role) => FORMS[role?.output] ?? DOCUMENT;

// -> { from: 'pack' | 'game', text } or null
export function notesOf(role) {
  if (role?.instructions) return { from: role.packId ? 'pack' : 'game', text: role.instructions };
  return role && TRADES[role.id] ? { from: 'game', text: TRADES[role.id] } : null;
}
