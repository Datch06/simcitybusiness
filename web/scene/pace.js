// When to draw and how sharp. Pure numbers, no DOM, so that it can be tested.

// Milliseconds to wait between two frames. 0: something is moving, draw now (60 a second at most).
export function frameGap(moving, { low = false, reducedMotion = false } = {}) {
  if (moving) return 15;
  if (reducedMotion) return 500;
  return low ? 125 : 83;
}

// Sharpness is capped by the screen and by the number of pixels to fill.
export const pixelRatio = (width, height, device, low) =>
  Math.max(1, Math.min(low ? 1.5 : 2, device || 1, Math.sqrt((low ? 1.2e6 : 2.4e6) / Math.max(1, width * height))));

// Fed with the time that followed each drawn frame. Says true once most of them stayed
// under 20 frames a second for a while, after the first seconds of loading.
export function createSlowWatch({ limit = 50, span = 6000, warmup = 4000 } = {}) {
  let start = null, seen = [];
  return {
    sample(interval, now) {
      start ??= now;
      // A second without a frame is a sleeping tab, not a slow machine.
      if (interval > 1000) { seen = []; return false; }
      if (now - start < warmup) return false;
      seen.push({ now, slow: interval > limit });
      while (seen.length > 1 && now - seen[1].now >= span) seen.shift();
      return now - seen[0].now >= span && seen.length >= 10 && seen.filter((s) => s.slow).length >= seen.length * 0.7;
    },
    reset() { start = null; seen = []; },
  };
}
