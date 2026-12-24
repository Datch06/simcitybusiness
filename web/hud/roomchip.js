// A click on a room of the office offers what can be done there, without covering it.
import { h } from './dom.js';
import { t } from './i18n.js';

export function createRoomChip(box, onHire) {
  let chip = null;
  const close = () => {
    if (!chip) return false;
    const had = chip.contains(document.activeElement);
    chip.remove();
    chip = null;
    if (had) box.querySelector('canvas')?.focus({ preventScroll: true });
    return true;
  };
  return {
    close,
    show(room) {
      close();
      if (!room || room.kind === 'boss') return;
      chip = h('div', { class: 'roomchip', role: 'group', 'aria-label': room.name },
        h('b', { text: room.name }),
        h('button', { type: 'button', class: 'primary', onclick: () => { close(); onHire(room.id); }, text: t('room.hire') }),
        h('button', { type: 'button', class: 'icon', 'aria-label': t('room.close'), onclick: close, text: '×' }));
      box.append(chip);
    },
  };
}
