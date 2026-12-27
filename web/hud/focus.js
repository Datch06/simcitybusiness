// Where the keyboard goes when what held it leaves the screen.
const usable = (node) => Boolean(node?.isConnected && node !== document.body && !node.disabled && !node.closest('[hidden], [inert]'));
const give = (node) => node?.focus({ preventScroll: true });

// The card on the desk, or the words that stand for it. Else the heading of what took its place.
const DESK = ['#desk .slot h2', '#desk [role="tab"][aria-selected="true"]', '#desk h2'];
export const toDesk = () => give(DESK.map((s) => document.querySelector(s)).find(Boolean));

// The control called `name` (its data-f), after its panel was drawn again.
export const toControl = (name, box = document) => give(box.querySelector(`[data-f="${name}"]`));

// -> a way back to the control in use now, even if its panel was drawn again meanwhile. Else to the desk.
export function bookmark() {
  const node = document.activeElement;
  const box = node?.closest('#top, #stage, #desk, #composer');
  const name = node?.dataset?.f;
  return () => {
    const again = usable(node) ? node : name && box?.querySelector(`[data-f="${name}"]`);
    if (usable(again)) give(again);
    else toDesk();
  };
}
