export class GameError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export const notFound = (what, id) => new GameError('not_found', `No ${what} "${id}".`, 404);

export function text(value, name, { max = 200, required = true } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) throw new GameError('invalid', `"${name}" is required.`);
    return '';
  }
  if (typeof value !== 'string') throw new GameError('invalid', `"${name}" must be a string.`);
  const clean = value.trim();
  if (required && !clean) throw new GameError('invalid', `"${name}" is required.`);
  if (clean.length > max) throw new GameError('invalid', `"${name}" is longer than ${max} characters.`);
  return clean;
}
