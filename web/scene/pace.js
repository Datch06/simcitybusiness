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

// Fed with the time that followed each drawn frame. Says true once at least nine of the last
// ten seconds were spent under 20 frames a second, with the game in front, after loading.
// Anything shorter is a busy moment, not a slow machine.
export function createSlowWatch({ limit = 50, span = 10000, warmup = 4000 } = {}) {
  let start = null, seen = [];
  return {
    sample(interval, now, front = true) {
      // Behind another window, the browser may slow the page down on purpose: start over.
      if (!front) { start = null; seen = []; return false; }
      start ??= now;
      // Five seconds without a frame is a sleeping computer.
      if (interval > 5000) { seen = []; return false; }
      if (now - start < warmup) return false;
      // Each sample stands for the time since the one before, so that seconds count, not frames.
      seen.push({ now, slow: interval > limit, time: seen.length ? now - seen[seen.length - 1].now : interval });
      while (seen.length > 1 && now - seen[1].now >= span) seen.shift();
      if (now - seen[0].now < span || seen.length < 10) return false;
      const total = (list) => list.reduce((sum, s) => sum + s.time, 0);
      return total(seen.filter((s) => s.slow)) >= total(seen) * 0.9;
    },
    reset() { start = null; seen = []; },
  };
}
