// The keyboard of a phone lies over the page without telling its layout. The game is told the height left
// above it, so that what is being written and its button stay in sight.
const PHONE = '(max-width: 700px)';
// Less than this is a bar of the browser coming or going, not a keyboard.
const KEYBOARD_PX = 150;
const WRITING = 'textarea, input:not([type="checkbox"], [type="radio"], [type="color"])';

export function followKeyboard(win = window) {
  const view = win.visualViewport;
  if (!view) return;
  const doc = win.document;
  const { body } = doc;

  const update = (reveal) => {
    const field = doc.activeElement?.matches(WRITING) ? doc.activeElement : null;
    // A page zoomed with two fingers is left alone.
    const covered = win.matchMedia(PHONE).matches && view.scale < 1.05 && win.innerHeight - view.height > KEYBOARD_PX;
    // A tap on a button can take the focus before it counts: nothing moves until the keyboard leaves.
    let where = body.dataset.keyboard;
    if (field) where = field.closest('#composer') ? 'composer' : 'page';
    if (!covered || !where) {
      delete body.dataset.keyboard;
      body.style.removeProperty('--visible');
      body.style.removeProperty('--shift');
      return;
    }
    body.dataset.keyboard = where;
    body.style.setProperty('--visible', `${view.height}px`);
    body.style.setProperty('--shift', `${view.offsetTop}px`);
    if (!reveal || !field) return;
    // The button first, then the field: if both cannot be seen, the words being written win.
    field.form?.querySelector('[type="submit"]')?.scrollIntoView({ block: 'nearest' });
    field.scrollIntoView({ block: 'nearest' });
  };

  view.addEventListener('resize', () => update(true));
  view.addEventListener('scroll', () => update(false));
  doc.addEventListener('focusin', () => update(true));
}
