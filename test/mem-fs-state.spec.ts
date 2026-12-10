import path from 'node:path';
import process from 'node:process';
import { describe, exnode, expect, it } from 'expect-node';
import { create as createMemFs } from 'mem-fs';
import type { MemFsEditorFile } from 'mem-fs-editor';
// mem-fs-editor, yeoman-environment and yeoman-generator use the state helpers themselves: imported before the mock,
// they keep them.
import 'mem-fs-editor';
import 'yeoman-environment';
import 'yeoman-generator';

// The state helpers of mem-fs-editor are deprecated in mem-fs-editor 13, a run must not depend on them: every export
// is a mock function for the modules imported after the mock, the ones of yeoman-test, which the run must not call.
const state = await exnode.mock<typeof import('mem-fs-editor/state')>('mem-fs-editor/state');
const { RunContextBase: RunContext } = await import('../src/run-context.ts');
const { default: helpers } = await import('../src/import.ts');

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
    for (const [name, helper] of Object.entries(state)) {
      expect(helper, name).not.toHaveBeenCalled();
    }
  });
});
