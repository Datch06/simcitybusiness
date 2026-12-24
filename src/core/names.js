// Names a file can keep on Windows as on Linux: a company and a pack move from one computer to another.

// Windows keeps a few names for its devices, whatever follows the first dot.
export const isDevice = (name) => /^(con|prn|aux|nul|(com|lpt)[0-9¹²³]) *(\.|$)/i.test(name);

// It also refuses some signs, and silently drops a dot or a space at the end of a name.
export const isPortable = (name) => !isDevice(name) && !/[<>:"/\\|?*\x00-\x1f]|[ .]$/.test(name);

// Windows takes "Notes.md" and "notes.md" for one file. -> the other spelling of `name` among `names`, if any
export const twinOf = (names, name) => names.find((other) => other !== name && other.toLowerCase() === name.toLowerCase());
