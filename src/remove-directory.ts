import { rmSync } from 'node:fs';

/**
 * Removes a directory recursively: nothing when it is missing, and retried while it is busy, as on Windows when a
 * process has just released a file of it.
 */
export const removeDirectory = (directory: string): void => {
  rmSync(directory, { recursive: true, force: true, maxRetries: 3 });
};
