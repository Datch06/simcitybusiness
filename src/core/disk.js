// When the disk refuses to write. What is recorded stays, nothing new can be: the game waits, says so, and tries again.
import { GameError } from './errors.js';

const REASONS = {
  ENOSPC: 'disk_full', EDQUOT: 'disk_full', EIO: 'disk_error', EROFS: 'disk_error', ENXIO: 'disk_error',
  disk_full: 'disk_full', disk_error: 'disk_error',
};
const MESSAGES = {
  disk_full: 'The disk is full. Free some space: nothing recorded is lost.',
  disk_error: 'The disk refuses to write. Nothing recorded is lost.',
};

// -> 'disk_full' | 'disk_error', or null when the error is about something else
export const diskReason = (error) => (Object.hasOwn(REASONS, error?.code ?? '') ? REASONS[error.code] : null);

export function diskError(error) {
  const reason = diskReason(error) ?? 'disk_error';
  return new GameError(reason, MESSAGES[reason], 507);
}
