// node:timers/promises: only a wait that can be called off.
export const setTimeout = (ms, value, { signal } = {}) => new Promise((resolve, reject) => {
  if (signal?.aborted) return reject(signal.reason);
  const stop = () => { clearTimeout(timer); reject(signal.reason); };
  const timer = globalThis.setTimeout(() => { signal?.removeEventListener('abort', stop); resolve(value); }, ms);
  signal?.addEventListener('abort', stop, { once: true });
  return undefined;
});
