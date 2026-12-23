// Tiny DOM helpers. Text always goes through textContent: nothing an agent wrote is ever parsed as HTML.
const SVG = 'http://www.w3.org/2000/svg';

function fill(node, props, children) {
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'class') node.setAttribute('class', value);
    else if (key === 'text') node.textContent = value;
    else if (key === 'value') node.value = value;
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children.flat(3)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : String(child));
  }
  return node;
}

export const h = (tag, props, ...children) => fill(document.createElement(tag), props, children);
export const s = (tag, props, ...children) => fill(document.createElementNS(SVG, tag), props, children);

// Rebuilds the content of a box and gives the keyboard back to the control that had it.
export function swap(box, ...children) {
  const active = document.activeElement;
  const mark = active && box.contains(active) ? active.dataset.f : null;
  const caret = mark ? [active.selectionStart, active.selectionEnd] : null;
  box.replaceChildren(...children.flat().filter(Boolean));
  const again = mark ? box.querySelector(`[data-f="${CSS.escape(mark)}"]`) : null;
  again?.focus({ preventScroll: true });
  if (again && typeof caret[0] === 'number') again.setSelectionRange?.(caret[0], caret[1]);
}
