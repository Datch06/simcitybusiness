// Short sounds made on the spot. Nothing plays before the first gesture of the player.
let audio = null;
let enabled = true;

const TUNES = {
  arrive: [[660, 0, 0.12], [880, 0.1, 0.18]],
  approve: [[523, 0, 0.1], [659, 0.08, 0.1], [784, 0.16, 0.1], [1047, 0.24, 0.3]],
  fix: [[440, 0, 0.1], [370, 0.11, 0.18]],
  drop: [[330, 0, 0.12], [220, 0.11, 0.22]],
  spotted: [[784, 0, 0.09], [988, 0.08, 0.09], [1319, 0.16, 0.26]],
  coins: [[1047, 0, 0.06], [1319, 0.06, 0.06], [1568, 0.12, 0.2]],
  send: [[494, 0, 0.08], [740, 0.07, 0.14]],
  answer: [[587, 0, 0.09], [784, 0.08, 0.16]],
};

export function armSound() {
  const wake = () => {
    const Context = window.AudioContext;
    if (!Context) return;
    audio ??= new Context();
    if (audio.state === 'suspended') audio.resume();
  };
  for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, wake, { capture: true });
}

export const setSound = (on) => { enabled = on; };

export function play(name) {
  if (!enabled || !audio || audio.state !== 'running') return;
  for (const [frequency, delay, length] of TUNES[name]) {
    const start = audio.currentTime + delay;
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    tone.type = 'triangle';
    tone.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.11, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    tone.connect(gain).connect(audio.destination);
    tone.start(start);
    tone.stop(start + length + 0.02);
  }
}
