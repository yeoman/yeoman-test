import path from 'node:path';
import process from 'node:process';
import { describe, expect, it, vi } from 'vitest';
import { create as createMemFs } from 'mem-fs';
import type { MemFsEditorFile } from 'mem-fs-editor';
import { RunContextBase as RunContext } from '../src/run-context.js';
import helpers from '../src/import.js';

// The state helpers of mem-fs-editor are deprecated in mem-fs-editor 13, a run must not depend on them.
vi.mock('mem-fs-editor/state', () => ({}));

describe('mem-fs state', () => {
  it('resets the commit state of the files on prepare', async () => {
    const filePath = path.resolve('/virtual/foo.txt');
    const memFs = createMemFs<MemFsEditorFile>();
    memFs.add({ path: filePath, contents: Buffer.from('foo'), state: 'modified', stateCleared: 'modified', committed: true });
    const cwd = process.cwd();
    const context = new RunContext(helpers.createDummyGenerator(), { memFs });
    try {
      await context.prepare();
    } finally {
      context.cleanupTemporaryDir();
      process.chdir(cwd);
    }

    const file = memFs.get(filePath);
    expect(file.state).toBe('modified');
    expect(file).not.toHaveProperty('stateCleared');
    expect(file).not.toHaveProperty('committed');
  });
});
