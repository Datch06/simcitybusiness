// Why the game cannot start, in the words of the player: the same for the program with its window and for a start file.
import { APP_NAME } from './config.js';
import { diskReason } from './core/disk.js';
import { t } from './i18n/index.js';

const DENIED = ['EACCES', 'EPERM'];

// -> the sentence, or null when there is nothing better to say than the error itself
export function startTrouble(locale, error) {
  const disk = diskReason(error);
  if (disk) return t(locale, `cli.${disk}`);
  if (error.code === 'newer_journal') return t(locale, 'cli.newer', { app: APP_NAME });
  if (DENIED.includes(error.code) && error.path) return t(locale, 'cli.denied', { app: APP_NAME, path: error.path });
  return null;
}
