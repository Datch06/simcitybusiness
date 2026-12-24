// A colour deep enough for the pale words written on it, keeping its hue.
const WORDS = '#fffaf0';

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const light = (hex) => channels(hex).map((v) => v / 255)
  .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);

// The contrast of WCAG, from 1 to 21.
export function ratio(a, b) {
  const [high, low] = [light(a), light(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

export function under(color) {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return color;
  let deep = color;
  while (ratio(WORDS, deep) < 4.5) deep = '#' + channels(deep).map((v) => Math.floor(v * 0.94).toString(16).padStart(2, '0')).join('');
  return deep;
}
