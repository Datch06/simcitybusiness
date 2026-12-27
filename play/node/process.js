// What the game asks about the machine. A page has no environment, no permission bits and a single process.
globalThis.process ??= { env: {}, platform: 'browser', pid: 1, versions: {} };
