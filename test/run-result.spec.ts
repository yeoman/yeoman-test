import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { mock } from 'node:test';
import { create as createMemFs } from 'mem-fs';
import { type MemFsEditorFile, create as createMemFsEditor } from 'mem-fs-editor';
import { afterEach, beforeAll, beforeEach, describe, it } from 'expect-node';
import RunContext from '../src/run-context.ts';
import RunResult from '../src/run-result.ts';
import helpers from '../src/import.ts';
import testContext, { result } from '../src/test-context.ts';

describe('run-result', () => {
  describe('constructor', () => {
    describe('without options', () => {
      it('uses current cwd', () => {
        assert.equal(new RunResult({} as any).cwd, process.cwd());
      });
    });
    describe('with fs option', () => {
      it('throws error without cwd', () => {
        assert.throws(() => new RunResult({ memFs: {} } as any));
      });
    });
    describe('with fs and cwd options', () => {
      const memFs = {};
      const cwd = {};
      const options = { memFs, cwd };
      let runResult: RunResult;
      beforeAll(() => {
        runResult = new RunResult(options as any);
      });
      it('loads memFs option', () => {
        assert.equal(runResult.memFs, memFs);
      });
      it('loads cwd option', () => {
        assert.equal(runResult.cwd, cwd);
      });
    });
    for (const optionName of ['env', 'generator', 'oldCwd', 'cwd', 'mockedGenerators']) {
      describe(`with ${optionName} option`, () => {
        const optionValue = {};
        const options: Record<string, unknown> = {};
        let runResult: RunResult;
        beforeAll(() => {
          options[optionName] = optionValue;
          runResult = new RunResult(options as any);
        });
        it('loads it', () => {
          assert.equal((runResult as any)[optionName], optionValue);
        });
        it('loads options option', () => {
          assert.equal(runResult.options, options);
        });
      });
    }
  });
  describe('#dumpFiles', () => {
    let runResult: RunResult;
    let consoleMock: ReturnType<typeof mock.method>;
    beforeEach(() => {
      const memFs = createMemFs<MemFsEditorFile>();
      const memFsEditor = createMemFsEditor(memFs);
      runResult = new RunResult({
        memFs,
        fs: memFsEditor,
        cwd: process.cwd(),
      } as any);
      consoleMock = mock.method(console, 'log');
      runResult.fs.write(path.resolve('test.txt'), 'test content');
      runResult.fs.write(path.resolve('test2.txt'), 'test2 content');
    });
    afterEach(() => {
      consoleMock.mock.restore();
    });
    it('dumps every file without an argument', () => {
      runResult.dumpFiles();
      assert.equal(consoleMock.mock.callCount(), 4);
      assert.equal(consoleMock.mock.calls[0].arguments[0], path.resolve('test.txt'));
      assert.equal(consoleMock.mock.calls[1].arguments[0], 'test content');
      assert.equal(consoleMock.mock.calls[2].arguments[0], path.resolve('test2.txt'));
      assert.equal(consoleMock.mock.calls[3].arguments[0], 'test2 content');
    });
    it('dumps a file with an argument', () => {
      runResult.dumpFiles(path.resolve('test.txt'));
      assert.equal(consoleMock.mock.callCount(), 1);
      assert.equal(consoleMock.mock.calls[0].arguments[0], 'test content');
      runResult.dumpFiles(path.resolve('test2.txt'));
      assert.equal(consoleMock.mock.callCount(), 2);
      assert.equal(consoleMock.mock.calls[1].arguments[0], 'test2 content');
    });
  });
  describe('#dumpFilenames', () => {
    let runResult: RunResult;
    let consoleMock: ReturnType<typeof mock.method>;
    beforeEach(() => {
      const memFs = createMemFs<MemFsEditorFile>();
      const memFsEditor = createMemFsEditor(memFs);
      runResult = new RunResult({
        memFs,
        fs: memFsEditor,
        cwd: process.cwd(),
      } as any);
      consoleMock = mock.method(console, 'log');
      runResult.fs.write(path.resolve('test.txt'), 'test content');
      runResult.fs.write(path.resolve('test2.txt'), 'test2 content');
    });
    afterEach(() => {
      consoleMock.mock.restore();
    });
    it('dumps every filename', () => {
      runResult.dumpFilenames();
      assert.equal(consoleMock.mock.callCount(), 2);
      assert.equal(consoleMock.mock.calls[0].arguments[0], path.resolve('test.txt'));
      assert.equal(consoleMock.mock.calls[1].arguments[0], path.resolve('test2.txt'));
    });
  });
  describe('#getSnapshot', () => {
    let runResult: RunResult;
    beforeEach(() => {
      const memFs = createMemFs<MemFsEditorFile>();
      const memFsEditor = createMemFsEditor(memFs);
      runResult = new RunResult({
        memFs,
        fs: memFsEditor,
        cwd: process.cwd(),
      } as any);
      runResult.fs.write(path.resolve('test.txt'), 'test content');
      runResult.fs.write(path.resolve('test2.txt'), 'test2 content');
    });
    it('should return every changed file', () => {
      assert.deepEqual(runResult.getSnapshot(), {
        'test.txt': {
          contents: 'test content',
          state: 'modified',
        },
        'test2.txt': {
          contents: 'test2 content',
          state: 'modified',
        },
      });
    });
  });
  describe('#getSnapshotState', () => {
    let runResult: RunResult;
    beforeEach(() => {
      const memFs = createMemFs<MemFsEditorFile>();
      const memFsEditor = createMemFsEditor(memFs);
      runResult = new RunResult({
        memFs,
        fs: memFsEditor,
        cwd: process.cwd(),
      } as any);
      runResult.fs.write(path.resolve('test.txt'), 'test content');
      runResult.fs.write(path.resolve('test2.txt'), 'test2 content');
    });
    it('should return every changed file', () => {
      assert.deepEqual(runResult.getStateSnapshot(), {
        'test.txt': {
          state: 'modified',
        },
        'test2.txt': {
          state: 'modified',
        },
      });
    });
    it('does not read the contents of the files', () => {
      const file = runResult.memFs.get(path.resolve('test.txt'));
      const { contents } = file;
      let reads = 0;
      Object.defineProperty(file, 'contents', {
        get() {
          reads++;
          return contents;
        },
      });

      assert.deepEqual(Object.keys(runResult.getStateSnapshot()), ['test.txt', 'test2.txt']);
      assert.equal(reads, 0);
    });
    it('forwards a filter function', () => {
      runResult.memFs.add({ path: path.resolve('test3.txt'), contents: Buffer.from('test3 content') });
      assert.deepEqual(
        runResult.getStateSnapshot(file => !file.path.endsWith('test.txt')),
        {
          'test2.txt': {
            state: 'modified',
          },
          'test3.txt': {},
        },
      );
    });
    it('forwards a glob', () => {
      assert.deepEqual(runResult.getStateSnapshot('**/test2.txt'), {
        'test2.txt': {
          state: 'modified',
        },
      });
    });
  });
  describe('#cleanup', () => {
    let cwd: string;
    let runResult: RunResult;
    beforeEach(() => {
      cwd = path.join(process.cwd(), 'fixtures', 'tmp');
      if (!fs.existsSync(cwd)) {
        fs.mkdirSync(cwd, { recursive: true });
      }

      runResult = new RunResult({
        cwd,
        oldCwd: path.join(process.cwd(), 'fixtures'),
      } as any);
    });
    afterEach(() => {});
    it('removes cwd', () => {
      assert.ok(fs.existsSync(runResult.cwd));
      runResult.cleanup();
      assert.ok(!fs.existsSync(runResult.cwd));
    });
    it('does nothing for a cwd already removed', () => {
      runResult.cleanup();
      runResult.cleanup();
      assert.ok(!fs.existsSync(runResult.cwd));
    });
  });
  describe('#[Symbol.dispose]', () => {
    const oldCwd = process.cwd();
    beforeEach(() => {
      process.chdir(oldCwd);
    });
    afterEach(() => {
      process.chdir(oldCwd);
    });
    it('restores the cwd and removes a temporary test directory', async () => {
      let cwd: string;
      {
        using runResult = await helpers.run(helpers.createDummyGenerator());
        ({ cwd } = runResult);
        assert.equal(process.cwd(), cwd);
      }

      assert.equal(process.cwd(), oldCwd);
      assert.ok(!fs.existsSync(cwd));
    });
    it('keeps the files of the result, in memory, once disposed', async () => {
      let disposed: RunResult;
      {
        using runResult = await helpers.run(
          helpers.createDummyGenerator(undefined, {
            writing(this: any) {
              this.fs.write(this.destinationPath('file.txt'), 'content');
            },
          }),
        );
        disposed = runResult;
      }

      assert.ok(!fs.existsSync(disposed.cwd));
      disposed.assertFile('file.txt');
      disposed.assertFileContent('file.txt', 'content');
      assert.deepEqual(Object.keys(disposed.getSnapshot()), ['file.txt']);
    });
    it('restores the cwd and keeps a test directory which is not temporary', async () => {
      const cwd = path.join(oldCwd, 'fixtures', 'dispose');
      fs.mkdirSync(cwd, { recursive: true });
      try {
        {
          using _runResult = await helpers.run(helpers.createDummyGenerator(), { cwd });
          assert.equal(process.cwd(), cwd);
        }

        assert.equal(process.cwd(), oldCwd);
        assert.ok(fs.existsSync(cwd));
      } finally {
        process.chdir(oldCwd);
        fs.rmSync(cwd, { recursive: true, force: true });
      }
    });
  });
  describe('#create', () => {
    const newSettings = { newOnly: 'foo', overrided: 'newOverrided' } as any;
    const newEnvironmentOptions = { newOnlyEnv: 'bar', overridedEnv: 'newOverridedEnv' } as any;
    const originalEnvironmentOptions = {
      originalOnlyEnv: 'originalOnlyEnv',
      overridedEnv: 'originalOverridedEnv',
    } as any;
    const originalSetting = {
      originalOnly: 'originalOnly',
      overrided: 'originalOverrided',
    } as any;
    const memFs = {} as any;
    let cwd: string;
    const oldCwd = {} as any;
    let runContext: RunContext;
    beforeAll(() => {
      cwd = process.cwd();
      runContext = new RunResult({
        memFs,
        cwd,
        oldCwd,
        envOptions: originalEnvironmentOptions,
        settings: originalSetting,
        helpers,
      } as any).create('foo', newSettings, newEnvironmentOptions);
    });
    it('returns a RunContext instance', () => {
      assert.ok(runContext instanceof RunContext);
    });
    it('forwards settings options', () => {
      // @ts-expect-error - testing behavior using unknown options
      assert.equal(runContext.settings.newOnly, 'foo');
    });
    it('forwards envOptions options', () => {
      // @ts-expect-error - testing behavior using unknown options
      assert.equal(runContext.envOptions.newOnlyEnv, 'bar');
    });
    it('forwards settings from the original RunResult', () => {
      // @ts-expect-error - testing behavior using unknown options
      assert.equal(runContext.settings.originalOnly, 'originalOnly');
    });
    it('forwards envOptions from the original RunResult', () => {
      // @ts-expect-error - testing behavior using unknown options
      assert.equal(runContext.envOptions.originalOnlyEnv, 'originalOnlyEnv');
    });
    it('forwards cwd from the original RunResult', () => {
      assert.equal(runContext.targetDirectory, cwd);
    });
    it('forwards oldCwd from the original RunResult', () => {
      // @ts-expect-error - testing private property
      assert.equal(runContext.oldCwd, oldCwd);
    });
    it('forwards memFs from the original RunResult to new RunContext', () => {
      assert.equal(runContext.memFs, memFs);
    });
    it('prefers settings passed to the method', () => {
      // @ts-expect-error - testing behavior using unknown options
      assert.equal(runContext.settings.overrided, 'newOverrided');
    });
    it('prefers envOptions passed to the method', () => {
      // @ts-expect-error - testing behavior using unknown options
      assert.equal(runContext.envOptions.overridedEnv, 'newOverridedEnv');
    });
    it('does not forward the namespace and the path of the original generator', () => {
      const runResult = new RunResult({
        memFs,
        cwd,
        oldCwd,
        envOptions: {},
        settings: { ...originalSetting, namespace: 'original:app', resolved: '/original/app/index.js' },
        helpers,
      } as any);

      const otherContext = runResult.create('other:app');
      assert.equal(otherContext.settings.namespace, undefined);
      assert.equal(otherContext.settings.resolved, undefined);
      // @ts-expect-error - testing behavior using unknown options
      assert.equal(otherContext.settings.originalOnly, 'originalOnly');

      const namedContext = runResult.create('other:app', { namespace: 'named:app', resolved: '/named/app/index.js' });
      assert.equal(namedContext.settings.namespace, 'named:app');
      assert.equal(namedContext.settings.resolved, '/named/app/index.js');
    });
  });
  describe('current runResult value', () => {
    describe('should proxy methods', () => {
      let runResult: RunResult;
      beforeEach(() => {
        const memFs = createMemFs<MemFsEditorFile>();
        const memFsEditor = createMemFsEditor(memFs);
        runResult = new RunResult({
          memFs,
          fs: memFsEditor,
          cwd: process.cwd(),
        } as any);
        runResult.fs.write(path.resolve('test.txt'), 'test content');
        runResult.fs.write(path.resolve('test2.txt'), 'test2 content');
        testContext.runResult = runResult;
      });
      for (const method of Object.getOwnPropertyNames(RunResult.prototype)) {
        it(`.${method}`, () => {
          assert.equal(result.assertFile, runResult.assertFile);
        });
      }
    });
  });

  it('provides mocked generators check helpers', async () => {
    const mockedNamespace = 'mocked:gen';
    const result = await helpers
      .run(
        helpers.createDummyGenerator(undefined, {
          async default() {
            await this.composeWith(mockedNamespace);
          },
        }),
      )
      .withMockedGenerators([mockedNamespace, 'another:gen']);

    result.assertGeneratorComposedOnce(mockedNamespace);
    result.assertGeneratorComposed(mockedNamespace);
    assert.ok(result.getGeneratorComposeCount(mockedNamespace) === 1);
    assert.equal(result.getComposedGenerators().length, 1);
    assert.ok(result.getComposedGenerators()[0] === mockedNamespace);

    result.assertGeneratorNotComposed('another:gen');
  });
});
