import assert from 'node:assert';
import path, { dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import process from 'node:process';
import { createRequire } from 'node:module';
import { existsSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { mock } from 'node:test';
import { promisify as promisify_ } from 'node:util';
import Generator from 'yeoman-generator';
import { afterEach, beforeEach, describe, expect, it } from 'expect-node';
import type Environment from 'yeoman-environment';
import { createEnv as createEnvironment } from '../src/default-environment.js';
import { TestAdapter } from '../src/adapter.ts';
import RunContext from '../src/run-context.ts';
import helpers, { YeomanTest, context, createHelpers } from '../src/import.ts';
import type { DefaultGeneratorApi } from '../types/type-helpers.js';

const [major, minor] = process.versions.node.split('.').map(Number);

/* Remove argument from promisify return */
const promisify = (function_: (done: (error?: unknown) => void) => void) => () => promisify_(function_)();
const require = createRequire(import.meta.url);
const __dirname = dirname(fileURLToPath(import.meta.url));

const { resolve, join } = path;

describe('yeoman-test', () => {
  const StubGenerator = class extends Generator {};
  let environment: ReturnType<typeof createEnvironment>;

  beforeEach(async () => {
    process.chdir(join(__dirname, './fixtures'));

    environment = await createEnvironment({ adapter: new TestAdapter() });
  });

  it.skipIf(major < 22 || (major == 22 && minor < 12))('yeoman-test should allow to be required', () => {
    require('../').default.createMockedGenerator();
  });

  describe('.createGenerator()', () => {
    it('create a new generator', async () => {
      const generator = await helpers.createGenerator('unicorn:app', {
        dependencies: [[StubGenerator, { namespace: 'unicorn:app' }]],
      });

      assert.ok(generator instanceof StubGenerator);
    });

    it('pass args params to the generator', async () => {
      const generator = await helpers.createGenerator('unicorn:app', {
        dependencies: [[StubGenerator, { namespace: 'unicorn:app' }]],
        generatorArgs: ['temp'],
      });

      assert.deepEqual(generator.args, ['temp']);
    });

    it('pass options param to the generator', async () => {
      const generator = await helpers.createGenerator('unicorn:app', {
        dependencies: [[StubGenerator, { namespace: 'unicorn:app' }]],
        generatorArgs: ['temp'],
        generatorOptions: {
          ui: 'tdd',
        } as any,
      });

      // @ts-expect-error - options are passed to the generator
      assert.equal(generator.options.ui, 'tdd');
    });

    it('creates the generator with a test adapter', async () => {
      const generator = await helpers.createGenerator('unicorn:app', {
        dependencies: [[StubGenerator, { namespace: 'unicorn:app' }]],
      });

      assert.ok(generator.env.adapter instanceof TestAdapter);
    });
  });

  describe('.mockPrompt()', () => {
    let generator: DefaultGeneratorApi;
    beforeEach(async () => {
      generator = await environment.instantiate<DefaultGeneratorApi>(helpers.createDummyGenerator(), {
        generatorArgs: [],
        generatorOptions: {},
      });
      helpers.mockPrompt(generator, { answer: 'foo' });
    });

    it('uses default values', () => {
      return generator.prompt([{ name: 'respuesta', message: 'foo', type: 'input', default: 'bar' }]).then(answers => {
        assert.equal(answers.respuesta, 'bar');
      });
    });

    it('uses default values when no answer is passed', async () => {
      const generator = await environment.instantiate<DefaultGeneratorApi>(helpers.createDummyGenerator(), {
        generatorArgs: [],
        generatorOptions: {},
      });
      helpers.mockPrompt(generator);
      return generator.prompt([{ name: 'respuesta', message: 'foo', type: 'input', default: 'bar' }]).then(answers => {
        assert.equal(answers.respuesta, 'bar');
      });
    });

    it('supports `null` answer for `list` type', async () => {
      const generator = await environment.instantiate<DefaultGeneratorApi>(helpers.createDummyGenerator(), {
        generatorArgs: [],
        generatorOptions: {},
      });

      helpers.mockPrompt(generator, {
        respuesta: null,
      });

      return generator.prompt([{ name: 'respuesta', message: 'foo', type: 'select', default: 'bar' }]).then(answers => {
        assert.equal(answers.respuesta, null);
      });
    });

    it('treats `null` as no answer for `input` type', async () => {
      const generator = await environment.instantiate<DefaultGeneratorApi>(helpers.createDummyGenerator(), {
        generatorArgs: [],
        generatorOptions: {},
      });

      helpers.mockPrompt(generator, {
        respuesta: null,
      });

      return generator.prompt([{ name: 'respuesta', message: 'foo', type: 'input', default: 'bar' }]).then(answers => {
        assert.equal(answers.respuesta, 'bar');
      });
    });

    it('uses `true` as the default value for `confirm` type', async () => {
      const generator = await environment.instantiate<DefaultGeneratorApi>(helpers.createDummyGenerator(), {
        generatorArgs: [],
        generatorOptions: {},
      });
      helpers.mockPrompt(generator, {});

      return generator.prompt([{ name: 'respuesta', message: 'foo', type: 'confirm' }]).then(answers => {
        assert.equal(answers.respuesta, true);
      });
    });

    it('supports `false` answer for `confirm` type', async () => {
      const generator = await environment.instantiate<DefaultGeneratorApi>(helpers.createDummyGenerator(), {
        generatorArgs: [],
        generatorOptions: {},
      });
      helpers.mockPrompt(generator, { respuesta: false });

      return generator.prompt([{ name: 'respuesta', message: 'foo', type: 'confirm' }]).then(answers => {
        assert.equal(answers.respuesta, false);
      });
    });

    it('prefers mocked values over defaults', () => {
      return generator.prompt([{ name: 'answer', message: 'foo', type: 'input', default: 'bar' }]).then(answers => {
        assert.equal(answers.answer, 'foo');
      });
    });

    it('can be call multiple time on the same generator', async () => {
      const generator = await environment.instantiate<DefaultGeneratorApi>(helpers.createDummyGenerator(), {
        generatorArgs: [],
        generatorOptions: {},
      });
      helpers.mockPrompt(generator, { foo: 1 });
      helpers.mockPrompt(generator, { foo: 2 });
      return generator.prompt({ message: 'bar', name: 'foo', type: 'input' }).then(answers => {
        assert.equal(answers.foo, 2);
      });
    });

    it('throws if answer is not provided', async () => {
      const generator = await environment.instantiate<DefaultGeneratorApi>(helpers.createDummyGenerator(), {
        generatorArgs: [],
        generatorOptions: {},
      });
      helpers.mockPrompt(generator, { foo: 1 }, { throwOnMissingAnswer: true });
      return generator.prompt([{ message: 'bar', name: 'notFound', type: 'input' }]).then(
        () => assert.fail(),
        (error: any) => {
          assert.equal(error.message, 'yeoman-test: question notFound was asked but answer was not provided');
        },
      );
    });

    describe('createHelpers()', () => {
      it('supports custom factory', () => {
        class Foo extends YeomanTest {}
        const testHelpers = createHelpers({ factory: () => new Foo() });
        expect(testHelpers instanceof Foo).toBe(true);
      });

      it('calls createEnv of a custom factory on its helpers', async () => {
        const createEnvironmentThis: unknown[] = [];
        class Foo extends YeomanTest {
          async createEnv(options: any) {
            createEnvironmentThis.push(this);
            return super.createEnv(options);
          }
        }
        const testHelpers = createHelpers({ factory: () => new Foo() });
        await testHelpers.createTestEnv();
        expect(createEnvironmentThis).toHaveLength(1);
        expect(createEnvironmentThis[0]).toBe(testHelpers);
      });
    });

    describe('.runDefault()', () => {
      it('throws if no default generator is configured', () => {
        const testHelpers = createHelpers({});
        assert.throws(() => {
          testHelpers.runDefault();
        }, /No default generator defined/);
      });

      it('runs default generator', () => {
        const testHelpers = createHelpers({ defaultGenerator: '/tmp/generator.js' });
        const settings = { namespace: 'dummy' };
        const environmentOptions = { cwd: '/tmp' };
        const runResult = {} as RunContext;
        const mockedRun = mock.method(testHelpers, 'run', () => runResult);

        const result = testHelpers.runDefault(settings, environmentOptions as any);

        assert.strictEqual(result, runResult);
        assert.strictEqual(mockedRun.mock.callCount(), 1);
        assert.deepStrictEqual(mockedRun.mock.calls[0].arguments, ['/tmp/generator.js', settings, environmentOptions]);
        mockedRun.mock.restore();
      });
    });

    it('keep prompt method asynchronous', () => {
      const spy = mock.fn();

      const promise = generator.prompt({ name: 'answer', type: 'input', message: 'dummy' }).then(() => {
        assert.strictEqual(spy.mock.callCount(), 1);
      });

      spy();
      return promise;
    });
  });

  describe('.run()', () => {
    describe('with a generator', () => {
      it(
        'return a RunContext object',
        promisify(done => {
          const context = helpers.run(helpers.createDummyGenerator());
          assert.ok(context instanceof RunContext);
          context.on('end', done);
        }),
      );
    });

    describe('with a namespace', () => {
      it(
        'return a RunContext object',
        promisify(done => {
          const context = helpers.run('simple:app').withEnvironment(environment => {
            environment.register(require.resolve('./fixtures/generator-simple/app'));
          });
          assert.ok(context instanceof RunContext);
          context.on('end', done);
        }),
      );
    });

    describe('with a relative path', () => {
      it('throws if generator is relative and importMeta is missing', () => {
        assert.throws(() => {
          helpers.run('./app/index.js');
        }, /importMeta is required to resolve relative generator paths/);
      });

      it('resolves relative generator path with importMeta.resolve', () => {
        const resolveMock = mock.fn((id: string) => `/resolved/${id}`);
        const testHelpers = createHelpers({
          importMeta: { resolve: resolveMock } as Pick<ImportMeta, 'resolve'>,
        });

        const context = testHelpers.run('./app/index.js');

        assert.strictEqual(resolveMock.mock.callCount(), 1);
        assert.deepStrictEqual(resolveMock.mock.calls[0].arguments, ['./app/index.js']);
        // @ts-expect-error - Generator is protected
        assert.strictEqual(context.Generator, '/resolved/./app/index.js');
      });

      it('resolves relative generator path with importMeta.resolve and url', () => {
        const resolveMock = mock.fn((id: string) => pathToFileURL(`/resolved/${id}`).toString());
        const testHelpers = createHelpers({
          importMeta: { resolve: resolveMock } as Pick<ImportMeta, 'resolve'>,
        });

        const context = testHelpers.run('./app/index.js');

        assert.strictEqual(resolveMock.mock.callCount(), 1);
        assert.deepStrictEqual(resolveMock.mock.calls[0].arguments, ['./app/index.js']);
        // @ts-expect-error - Generator is protected
        assert.strictEqual(context.Generator, fileURLToPath(pathToFileURL('/resolved/./app/index.js').toString()));
      });
    });

    describe('with a url', () => {
      it('converts the url to a file path', () => {
        const context = helpers.run(pathToFileURL('/resolved/./app/index.js').toString());

        assert.ok(context instanceof RunContext);
        // @ts-expect-error - Generator is protected
        assert.strictEqual(context.Generator, fileURLToPath(pathToFileURL('/resolved/./app/index.js').toString()));
      });
    });

    it('pass settings to RunContext', () => {
      const runContext = helpers.run(helpers.createDummyGenerator(), {
        namespace: 'foo',
      });
      assert.equal(runContext.settings.namespace, 'foo');
    });

    it('pass envOptions to RunContext', () => {
      const environmentOptions = { foo: 2 } as any;
      const runContext = helpers.run(helpers.createDummyGenerator(), undefined, environmentOptions);
      assert.equal(runContext.envOptions, environmentOptions);
    });

    it('runs in the cwd setting after a previous run', async () => {
      await helpers.run(helpers.createDummyGenerator());
      const cwd = mkdtempSync(join(realpathSync(tmpdir()), 'yeoman-test-cwd-'));
      let generatorCwd: string | undefined;
      let destinationRoot: string | undefined;
      try {
        await helpers.run(
          class extends Generator {
            writing() {
              generatorCwd = process.cwd();
              destinationRoot = this.destinationRoot();
            }
          },
          { cwd, tmpdir: false },
        );
        expect({ generatorCwd, destinationRoot }).toEqual({ generatorCwd: cwd, destinationRoot: cwd });
      } finally {
        context.startNewContext();
        rmSync(cwd, { recursive: true });
      }
    });

    it(
      'catch env errors',
      promisify(done => {
        helpers
          .run(
            class extends helpers.createDummyGenerator() {
              throws() {
                this.env.emit('error', new Error('an error'));
              }
            },
          )
          .on('error', _ => {
            done();
          });
      }),
    );

    it(
      'catch generator emitted errors',
      promisify(done => {
        helpers
          .run(
            class extends helpers.createDummyGenerator() {
              throws() {
                this.emit('error', new Error('an error'));
              }
            },
          )
          .on('error', _ => {
            done();
          });
      }),
    );

    it(
      'catch generator thrown errors',
      promisify(done => {
        helpers
          .run(
            class extends helpers.createDummyGenerator() {
              throws() {
                throw new Error('Some error.');
              }
            },
          )
          .on('error', _ => {
            done();
          });
      }),
    );

    // This is a workaround for corner case were an error is not correctly emitted
    // See https://github.com/yeoman/generator/pull/1155
    it(
      'catch run errors',
      promisify(done => {
        helpers.run(class extends Generator {}, {}, { catchGeneratorError: true } as any).on('error', _ => {
          done();
        });
      }),
    );

    it('runs the generator once when the context is awaited twice', async () => {
      const exec = mock.fn();
      const runContext = helpers.run(
        class extends Generator {
          exec() {
            exec();
          }
        },
      );
      const runResult = await runContext;

      expect(await runContext).toBe(runResult);
      expect(exec.mock.callCount()).toBe(1);
    });

    describe('with files', () => {
      it('write files to mem-fs', async () => {
        const runResult = await helpers.run(helpers.createDummyGenerator()).withFiles({ 'foo.txt': 'foo', 'foo.json': { foo: 'bar' } });
        expect(runResult.getSnapshot()).toMatchInlineSnapshot(`
          {
            "foo.json": {
              "contents": "{
            "foo": "bar"
          }
          ",
              "stateCleared": "modified",
            },
            "foo.txt": {
              "contents": "foo",
              "stateCleared": "modified",
            },
          }
        `);
      });

      it('write files with relative path to mem-fs', async () => {
        const runResult = await helpers
          .run(helpers.createDummyGenerator())
          .withFiles('sub', { 'foo.txt': 'foo', 'foo.json': { foo: 'bar' } });
        expect(runResult.getSnapshot()).toMatchInlineSnapshot(`
          {
            "sub/foo.json": {
              "contents": "{
            "foo": "bar"
          }
          ",
              "stateCleared": "modified",
            },
            "sub/foo.txt": {
              "contents": "foo",
              "stateCleared": "modified",
            },
          }
        `);
      });

      it('write string .yo-rc.json to mem-fs', async () => {
        const runResult = await helpers.run(helpers.createDummyGenerator()).withYoRc('{"foo": "bar"}');
        expect(runResult.getSnapshot()).toMatchInlineSnapshot(`
          {
            ".yo-rc.json": {
              "contents": "{"foo": "bar"}",
              "stateCleared": "modified",
            },
          }
        `);
      });

      it('write object .yo-rc.json to mem-fs', async () => {
        const runResult = await helpers.run(helpers.createDummyGenerator()).withYoRc({ foo: 'bar' });
        expect(runResult.getSnapshot()).toMatchInlineSnapshot(`
          {
            ".yo-rc.json": {
              "contents": "{
            "foo": "bar"
          }
          ",
              "stateCleared": "modified",
            },
          }
        `);
      });

      it('merges object .yo-rc.json to mem-fs', async () => {
        const runResult = await helpers.run(helpers.createDummyGenerator()).withYoRc({ foo: 'bar' }).withYoRc({ bar: 'foo' });
        expect(runResult.getSnapshot()).toMatchInlineSnapshot(`
          {
            ".yo-rc.json": {
              "contents": "{
            "foo": "bar",
            "bar": "foo"
          }
          ",
              "stateCleared": "modified",
            },
          }
        `);
      });

      it('writes object GeneratorConfig to mem-fs', async () => {
        const runResult = await helpers
          .run(helpers.createDummyGenerator())
          .withYoRcConfig('ns', { foo: 'bar' })
          .withYoRcConfig('ns.child', { bar: 'foo' });
        expect(runResult.getSnapshot()).toMatchInlineSnapshot(`
          {
            ".yo-rc.json": {
              "contents": "{
            "ns": {
              "foo": "bar",
              "child": {
                "bar": "foo"
              }
            }
          }
          ",
              "stateCleared": "modified",
            },
          }
        `);
      });

      it('write files to mem-fs', async () => {
        const runResult = await helpers
          .run(helpers.createDummyGenerator())
          .withFiles({ 'foo.txt': 'foo', 'foo.json': { foo: 'bar' } })
          .commitFiles();
        assert.ok(existsSync(resolve(runResult.cwd, 'foo.txt')));
        assert.ok(existsSync(resolve(runResult.cwd, 'foo.json')));
      });
    });

    describe('callbacks', () => {
      it('calls in order', async () => {
        const order: string[] = [];

        const runContext = helpers.run(helpers.createDummyGenerator());
        await runContext
          .onGenerator(function (newGenerator) {
            assert.strictEqual(this, runContext);
            assert.strictEqual(this.generator, newGenerator);
            order.push('onGenerator 0');
          })
          .onGenerator(function (newGenerator) {
            assert.strictEqual(this, runContext);
            assert.strictEqual(this.generator, newGenerator);
            order.push('onGenerator 1');
          })
          .onEnvironment(function (environment) {
            assert.strictEqual(this, runContext);
            assert.strictEqual(this.env, environment);
            order.push('onEnvironment 0');
          })
          .onEnvironment(function (environment) {
            assert.strictEqual(this, runContext);
            assert.strictEqual(this.env, environment);
            order.push('onEnvironment 1');
          })
          .onTargetDirectory(function (targetDirectory) {
            assert.strictEqual(this, runContext);
            assert.strictEqual(this.targetDirectory!, targetDirectory);
            order.push('onTargetDir 0');
          })
          .onTargetDirectory(function (targetDirectory) {
            assert.strictEqual(this, runContext);
            assert.strictEqual(this.targetDirectory!, targetDirectory);
            order.push('onTargetDir 1');
          });

        assert.deepStrictEqual(order, [
          'onTargetDir 0',
          'onTargetDir 1',
          'onEnvironment 0',
          'onEnvironment 1',
          'onGenerator 0',
          'onGenerator 1',
        ]);
      });
    });
  });

  describe('.createTestEnv', () => {
    let mockedCreateEnvironment: ReturnType<typeof mock.method>;
    const createEnvironmentReturn = {};
    beforeEach(() => {
      mockedCreateEnvironment = mock.method(helpers, 'createEnv', () => Promise.resolve(createEnvironmentReturn) as Promise<Environment>);
    });
    afterEach(() => {
      mockedCreateEnvironment.mock.restore();
    });
    it('calls mocked createEnv', async () => {
      assert.equal(await helpers.createTestEnv(), createEnvironmentReturn);
      assert.strictEqual(mockedCreateEnvironment.mock.callCount(), 1);
    });
    it('calls mocked createEnv with newErrorHandler option', async () => {
      assert.equal(await helpers.createTestEnv(), createEnvironmentReturn);
      assert.equal((mockedCreateEnvironment.mock.calls[0].arguments[0] as any).newErrorHandler, true);
    });
    it('calls mocked createEnv with sharedOptions.localConfigOnly option', async () => {
      assert.equal(await helpers.createTestEnv(), createEnvironmentReturn);
      assert.equal((mockedCreateEnvironment.mock.calls[0].arguments[0] as any).sharedOptions.localConfigOnly, true);
    });
    it('copies the data of the helpers environment options and keeps their instances', async () => {
      class Store {
        readonly #namespaces = ['foo:bar'];
        getNamespaces() {
          return this.#namespaces;
        }
      }
      const store = new Store();
      const nested = { foo: 'bar' };
      const testHelpers = createHelpers({ environmentOptions: { store, nested } as any });
      const environmentOptions: any = await testHelpers.createTestEnv(async options => options as any);

      expect(environmentOptions.nested).toEqual(nested);
      expect(environmentOptions.nested).not.toBe(nested);
      expect(environmentOptions.store).toBe(store);
      expect(environmentOptions.store.getNamespaces()).toEqual(['foo:bar']);
    });
  });
  describe('.prepareTemporaryFolder', () => {
    it('should create a temporaryFolder', async () => {
      const oldCwd = process.cwd();
      const context = await helpers.prepareTemporaryDir();
      assert.notEqual(process.cwd(), oldCwd);
      assert.equal(context.oldCwd, oldCwd);
      context.cleanup();
      assert.equal(process.cwd(), oldCwd);
    });
  });
});
