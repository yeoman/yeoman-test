import crypto from 'node:crypto';
import { realpathSync } from 'node:fs';
import path, { isAbsolute, join as pathJoin, resolve } from 'node:path';
import assert from 'node:assert';
import { EventEmitter } from 'node:events';
import { tmpdir } from 'node:os';
import process from 'node:process';
import { mock } from 'node:test';
import { camelCase, kebabCase, merge as lodashMerge, set as lodashSet } from 'lodash-es';
import { type Store, create as createMemFs } from 'mem-fs';
import type {
  BaseEnvironmentOptions,
  BaseGenerator,
  GetGeneratorConstructor,
  GetGeneratorOptions,
  LookupOptions,
  PromptAnswers,
} from '@yeoman/types';
import { type MemFsEditor, type MemFsEditorFile, create as createMemFsEditor } from 'mem-fs-editor';
import type { DefaultEnvironmentApi, DefaultGeneratorApi } from '../types/type-helpers.js';
import RunResult, { type RunResultOptions } from './run-result.ts';
import defaultHelpers, { type CreateEnv as CreateEnvironment, type Dependency, type YeomanTest } from './helpers.ts';
import {
  type AskedQuestions,
  type DummyPromptCallback,
  type DummyPromptOptions,
  type MockTracker,
  type TestAdapterOptions,
} from './adapter.ts';
import { removeDirectory } from './remove-directory.ts';
import testContext from './test-context.ts';

const tempDirectory = realpathSync(tmpdir());

/**
 * Creates a tracker for the mocks of a context, so they are released with the context instead of being kept by the
 * global tracker of node:test until `mock.reset()`.
 * node:test doesn't export the MockTracker class: falls back to the global tracker if the class of `mock` can't be used.
 */
const createMockTracker = (): MockTracker => {
  try {
    const mockTracker = new (mock.constructor as new () => MockTracker)();
    return typeof mockTracker.fn === 'function' ? mockTracker : mock;
  } catch {
    return mock;
  }
};

/**
 * Provides settings for creating a `RunContext`.
 */
export type RunContextSettings = {
  /**
   * Automatically run this generator in a tmp dir
   * @default true
   */
  tmpdir?: boolean;

  cwd?: string;

  oldCwd?: string;

  forwardCwd?: boolean;

  autoCleanup?: boolean;

  memFs?: Store<MemFsEditorFile>;

  /**
   * File path to the generator (only used if Generator is a constructor)
   */
  resolved?: string;

  /**
   * Namespace (only used if Generator is a constructor)
   * @default 'gen:test'
   */
  namespace?: string;

  /**
   * Tracker of the mocks of the context: the mocked generators, the spawn stub and the spies of the test adapter.
   * Pass the `t.mock` of a node:test test context to tie them to the test.
   * Defaults to a tracker of the context, reset when the context is restored.
   */
  mockTracker?: MockTracker;
};

type PromiseRunResult<GeneratorType extends BaseGenerator, ResultType = RunResult<GeneratorType>> = Promise<ResultType>;
type MockedGeneratorFactory<GenParameter extends BaseGenerator = DefaultGeneratorApi> = (
  GeneratorClass?: GetGeneratorConstructor<GenParameter>,
) => GetGeneratorConstructor<GenParameter>;
type EnvironmentOptions = BaseEnvironmentOptions & { createEnv?: CreateEnvironment };

export class RunContextBase<
  GeneratorType extends BaseGenerator = DefaultGeneratorApi,
  ResultType = RunResult<GeneratorType>,
> extends EventEmitter {
  readonly mockedGenerators: Record<string, unknown> = {};
  env!: DefaultEnvironmentApi;
  generator!: GeneratorType;
  readonly settings: RunContextSettings;
  readonly envOptions: EnvironmentOptions;
  completed = false;
  targetDirectory?: string;
  editor!: MemFsEditor;
  memFs: Store<MemFsEditorFile>;
  spawnStub?: any;
  mockedGeneratorFactory: MockedGeneratorFactory;
  readonly mockTracker: MockTracker;
  readonly askedQuestions: AskedQuestions = [];

  protected environmentPromise?: PromiseRunResult<GeneratorType, ResultType>;

  private args: string[] = [];
  private options: Partial<Omit<GetGeneratorOptions<GeneratorType>, 'env' | 'namespace' | 'resolved'>> = {};
  private answers?: any;
  private readonly adapterOptions: Omit<TestAdapterOptions, 'mockedAnswers'> = {};
  private keepFsState?: boolean;

  private readonly onGeneratorCallbacks: Array<(this: this, generator: GeneratorType) => any> = [];

  private readonly onTargetDirectoryCallbacks: Array<(this: this, targetDirectory: string) => any> = [];

  private readonly onEnvironmentCallbacks: Array<(this: this, environment: DefaultEnvironmentApi) => any> = [];

  private readonly inDirCallbacks: any[] = [];
  protected readonly Generator?: string | GetGeneratorConstructor<GeneratorType>;
  protected readonly helpers: YeomanTest;
  private readonly temporaryDir = path.join(tempDirectory, crypto.randomBytes(20).toString('hex'));

  private oldCwd?: string;
  private enterTargetDirectory = false;
  private eventListenersSet = false;
  private envCB:
    ((this: this, environment: DefaultEnvironmentApi) => DefaultEnvironmentApi | void | Promise<DefaultEnvironmentApi | void>) | undefined;

  private built = false;
  private ran = false;
  private errored = false;
  private readonly beforePrepareCallbacks: Array<(this: this) => void | Promise<void>> = [];
  private environmentRun?: (this: this, env: DefaultEnvironmentApi, gen: GeneratorType) => void | Promise<void>;

  /**
   * This class provide a run context object to façade the complexity involved in setting
   * up a generator for testing
   * @constructor
   * @param Generator - Namespace or generator constructor. If the later
   *                                       is provided, then namespace is assumed to be
   *                                       'gen:test' in all cases
   * @param settings
   * @return {this}
   */

  constructor(
    generatorType?: string | GetGeneratorConstructor<GeneratorType>,
    settings?: RunContextSettings,
    environmentOptions: EnvironmentOptions = {},
    helpers = defaultHelpers,
  ) {
    super();
    this.settings = {
      ...settings,
    };
    this.Generator = generatorType;

    this.envOptions = environmentOptions;

    this.oldCwd = this.settings.oldCwd;
    if (this.settings.cwd) {
      // Entered on prepare: creating a context doesn't change the cwd, which the previous context restores
      // when this one starts.
      this.targetDirectory = path.resolve(this.settings.cwd);
      this.settings.tmpdir = false;
      this.enterTargetDirectory = true;
    }

    this.helpers = helpers;
    this.memFs = settings?.memFs ?? createMemFs();
    this.mockTracker = this.settings.mockTracker ?? createMockTracker();
    this.mockedGeneratorFactory = GeneratorClass => this.helpers.createMockedGenerator(GeneratorClass as any, this.mockTracker) as any;
  }

  createRunResult(): ResultType {
    return new RunResult(this._createRunResultOptions()) as ResultType;
  }

  /**
   * Run the generator on the environment and promises a RunResult instance.
   * @return {PromiseRunResult} Promise a RunResult instance.
   */
  async run(): PromiseRunResult<GeneratorType, ResultType> {
    this.ran = true;

    if (!this.built) {
      await this.build();
    }

    try {
      const environmentRun = this.environmentRun ?? ((env, generator) => env.runGenerator(generator));
      await environmentRun.call(this, this.env, this.generator);
    } finally {
      this.helpers.restorePrompt(this.env);
      this.completed = true;
    }

    const runResult = this.createRunResult();
    testContext.runResult = runResult as RunResult;
    return runResult;
  }

  // If any event listeners is added, setup event listeners emitters
  on(eventName: string | symbol, listener: (...arguments_: any[]) => void): this {
    super.on(eventName, listener);
    // Don't setup emitters if on generator envent.
    if (eventName !== 'generator') {
      this.setupEventListeners();
    }

    return this;
  }

  /**
   * @deprecated
   * Clean the provided directory, then change directory into it
   * @param  dirPath - Directory path (relative to CWD). Prefer passing an absolute
   *                            file path for predictable results
   * @param [cb] - callback who'll receive the folder path as argument
   * @return run context instance
   */
  inDir(dirPath: string, callback?: (folderPath: string) => void): this {
    this.setDir(dirPath, true);
    this.helpers.testDirectory(dirPath, error => {
      if (error) {
        this.completed = true;
        throw error;
      }

      return callback?.call(this, path.resolve(dirPath));
    });
    return this;
  }

  /**
   * Register an callback to prepare the destination folder.
   * @param [cb]  - callback who'll receive the folder path as argument
   * @return this - run context instance
   */
  doInDir(callback: (folderPath: string) => void): this {
    this.inDirCallbacks.push(callback);
    return this;
  }

  /**
   * @deprecated
   * Change directory without deleting directory content.
   * @param  dirPath - Directory path (relative to CWD). Prefer passing an absolute
   *                            file path for predictable results
   * @return run context instance
   */
  cd(dirPath: string): this {
    dirPath = path.resolve(dirPath);
    this.setDir(dirPath, false);
    this.changeDirectory(dirPath);
    return this;
  }

  /**
   * Cleanup a temporary directory and change the CWD into it
   *
   * This method is called automatically when creating a RunContext. Only use it if you need
   * to use the callback.
   *
   * @param [cb]  - callback who'll receive the folder path as argument
   * @return this - run context instance
   */
  inTmpDir(callback?: (folderPath: string) => void): this {
    return this.inDir(this.temporaryDir, callback);
  }

  /**
   * Restore cwd to initial cwd.
   * @return {this} run context instance
   */

  restore() {
    if (!this.settings.mockTracker && this.mockTracker !== mock) {
      // Restore what the mocks of the context patched, like `mock.reset()` does for the global tracker.
      this.mockTracker.reset();
    }

    if (this.oldCwd) {
      process.chdir(this.oldCwd);
    }

    return this;
  }

  /**
   * Clean the directory used for tests inside inDir/inTmpDir
   * @param  {Boolean} force - force directory cleanup for not tmpdir
   */
  cleanup() {
    this.restore();
    if (this.settings.tmpdir !== false) {
      this.cleanTestDirectory();
    }
  }

  /**
   * Clean the directory used for tests inside inDir/inTmpDir
   * @param  {Boolean} force - force directory cleanup for not tmpdir
   */
  cleanupTemporaryDir() {
    this.restore();
    removeDirectory(this.temporaryDir);
  }

  /**
   * Restores the cwd, and cleans the test directory when it is a temporary one: a context held with `using` is cleaned
   * up at the end of its block.
   * @example
   * using context = helpers.create(Generator);
   */
  [Symbol.dispose](): void {
    this.cleanup();
  }

  /**
   * Clean the directory used for tests inside inDir/inTmpDir
   * @param force - force directory cleanup for not tmpdir
   */
  cleanTestDirectory(force = false) {
    if (!force && this.settings.tmpdir === false) {
      throw new Error('Cleanup test dir called with false tmpdir option.');
    }

    if (this.targetDirectory) {
      removeDirectory(this.targetDirectory);
    }
  }

  /**
   * TestAdapter options.
   */
  withAdapterOptions(options: Omit<TestAdapterOptions, 'mockedAnswers'>) {
    Object.assign(this.adapterOptions, options);
    return this;
  }

  /**
   * Create an environment
   *
   * This method is called automatically when creating a RunContext. Only use it if you need
   * to use the callback.
   *
   * @param {Function} [cb] - callback who'll receive the folder path as argument
   * @return {this} run context instance
   */
  withEnvironment(
    callback: (this: this, environment: DefaultEnvironmentApi) => DefaultEnvironmentApi | void | Promise<DefaultEnvironmentApi | void>,
  ): this {
    this.envCB = callback;
    return this;
  }

  /**
   * Customize enviroment run method.
   *
   * @param callback
   * @return {this} run context instance
   */
  withEnvironmentRun(callback: (this: this, env: DefaultEnvironmentApi, gen: GeneratorType) => void | Promise<void>): this {
    this.environmentRun = callback;
    return this;
  }

  /**
   * Run lookup on the environment.
   *
   * @param lookups - lookup to run.
   */
  withLookups(lookups: LookupOptions | LookupOptions[]): this {
    return this.onEnvironment(async environment => {
      lookups = Array.isArray(lookups) ? lookups : [lookups];
      for (const lookup of lookups) {
        await environment.lookup(lookup);
      }
    });
  }

  /**
   * Provide arguments to the run context
   * @param  args - command line arguments as Array or space separated string
   */
  withArguments(arguments_: string | string[]): this {
    const argumentsArray = typeof arguments_ === 'string' ? arguments_.split(' ') : arguments_;
    assert.ok(Array.isArray(argumentsArray), 'args should be either a string separated by spaces or an array');
    this.args = [...this.args, ...argumentsArray];
    return this;
  }

  /**
   * Provide options to the run context
   * @param  {Object} options - command line options (e.g. `--opt-one=foo`)
   * @return {this}
   */

  withOptions(options: Partial<Omit<GetGeneratorOptions<GeneratorType>, 'env' | 'namespace' | 'resolved'>>): this {
    if (!options) {
      return this;
    }

    // Add options as both kebab and camel case. This is to stay backward compatibles with
    // the switch we made to meow for options parsing.
    // On a copy, the object belongs to the caller.
    const optionsAny: any = { ...options };
    for (const key of Object.keys(options)) {
      optionsAny[camelCase(key)] = optionsAny[key];
      optionsAny[kebabCase(key)] = optionsAny[key];
    }

    this.options = { ...this.options, ...optionsAny };
    return this;
  }

  /**
   * @deprecated
   * Mock the prompt with dummy answers
   * @param  answers - Answers to the prompt questions
   * @param  options - Options or callback.
   * @param  {Function} [options.callback] - Callback.
   * @param  {Boolean} [options.throwOnMissingAnswer] - Throw if a answer is missing.
   * @return {this}
   */

  withPrompts(answers: PromptAnswers, options?: Omit<DummyPromptOptions, 'mockedAnswers'>) {
    return this.withAnswers(answers, options);
  }

  /**
   * Mock answers for prompts
   * @param  answers - Answers to the prompt questions
   * @param  options - Options or callback.
   * @return {this}
   */
  withAnswers(answers: PromptAnswers, options?: Omit<DummyPromptOptions, 'mockedAnswers'>) {
    this.answers = { ...this.answers, ...answers };
    if (options) {
      this.withAdapterOptions(options);
    }
    return this;
  }

  /**
   * Provide dependent generators
   * @param {Array} dependencies - paths to the generators dependencies
   * @return {this}
   * @example
   * var angular = new RunContext('../../app');
   * angular.withGenerators([
   *   '../../common',
   *   '../../controller',
   *   '../../main',
   *   [helpers.createDummyGenerator(), 'testacular:app']
   * ]);
   * angular.on('end', function () {
   *   // assert something
   * });
   */

  withGenerators(dependencies: Dependency[]): this {
    assert.ok(Array.isArray(dependencies), 'dependencies should be an array');
    return this.onEnvironment(async environment => {
      for (const dependency of dependencies) {
        if (typeof dependency === 'string') {
          environment.register(dependency);
        } else {
          environment.register(...dependency);
        }
      }
    });
  }

  withSpawnMock<StubType = ReturnType<typeof mock.fn>>(
    options?:
      | ((...arguments_: any[]) => any)
      | {
          stub?: (...arguments_: any[]) => any;
          registerNodeMockDefaults?: boolean;
          callback?: ({ stub, implementation }: { stub: StubType; implementation: any }) => void | Promise<void>;
        },
  ): this {
    if (this.spawnStub) {
      throw new Error('Multiple withSpawnMock calls');
    }

    const registerNodeMockDefaults = typeof options === 'function' ? false : (options?.registerNodeMockDefaults ?? true);
    let implementation: any;
    if (registerNodeMockDefaults) {
      const defaultChild = { stdout: { on() {} }, stderr: { on() {} } };
      const defaultReturn = { exitCode: 0, stdout: '', stderr: '' };

      implementation = (...arguments_: any[]) => {
        const [methodName] = arguments_;
        if (methodName === 'spawnCommand' || methodName === 'spawn') {
          return Object.assign(Promise.resolve({ ...defaultReturn }), defaultChild);
        }
        if (methodName === 'spawnCommandSync' || methodName === 'spawnSync') {
          return { ...defaultReturn };
        }
      };
    }

    const stub: StubType =
      typeof options === 'function' ? options : ((options?.stub ?? this.mockTracker.fn(() => {}, implementation)) as any);
    const callback = typeof options === 'function' ? undefined : options?.callback;

    if (callback) {
      this.onBeforePrepare(async () => {
        await callback({ stub, implementation });
      });
    }

    this.spawnStub = stub;
    return this.onEnvironment(environment => {
      environment.on('compose', (_namespace, generator) => {
        const createCallback = (method: string) =>
          function (this: any, ...arguments_: any[]) {
            return (stub as (...args: any[]) => void).call(this, method, ...arguments_);
          };

        generator.spawnCommand = createCallback('spawnCommand');
        generator.spawnCommandSync = createCallback('spawnCommandSync');
        generator.spawn = createCallback('spawn');
        generator.spawnSync = createCallback('spawnSync');
      });
    });
  }

  withMockedGeneratorFactory(mockedGeneratorFactory: MockedGeneratorFactory): this {
    this.mockedGeneratorFactory = mockedGeneratorFactory;
    return this;
  }

  /**
   * Create mocked generators
   * @param namespaces - namespaces of mocked generators
   * @return this
   * @example
   * var angular = helpers
   *   .create('../../app')
   *   .withMockedGenerators([
   *     'foo:app',
   *     'foo:bar',
   *   ])
   *   .run()
   *   .then(runResult => assert(runResult
   *     .mockedGenerators['foo:app']
 .calledOnce));
   */

  withMockedGenerators(namespaces: string[]): this {
    assert.ok(Array.isArray(namespaces), 'namespaces should be an array');
    const mockedGenerators = Object.fromEntries(namespaces.map(namespace => [namespace, this.mockedGeneratorFactory()]));
    Object.assign(this.mockedGenerators, mockedGenerators);
    return this.onEnvironment(environment => {
      for (const [namespace, mockedGenerator] of Object.entries(mockedGenerators)) {
        // Keep the paths of the generator it replaces, its package and sibling modules are still looked up there.
        // A path with an extension also saves the environment from trying to resolve 'unknown', the path of a stub.
        const { resolved = path.join('unknown', 'index.js'), packagePath } = environment.getGeneratorMeta(namespace) ?? {};
        environment.register(mockedGenerator, { namespace, resolved, packagePath });
      }
    });
  }

  /**
   * Mock the local configuration with the provided config
   * @param localConfig - should look just like if called config.getAll()
   */
  withLocalConfig(localConfig: any): this {
    assert.ok(typeof localConfig === 'object', 'config should be an object');
    return this.onGenerator(generator => (generator as any).config.defaults(localConfig));
  }

  /**
   * Don't reset mem-fs state cleared to aggregate snapshots from multiple runs.
   */
  withKeepFsState(): this {
    this.keepFsState = true;
    return this;
  }

  /**
   * Add files to mem-fs.
   * Files will be resolved relative to targetDir.
   *
   * Files with Object content will be merged to existing content.
   * To avoid merging, `JSON.stringify` the content.
   */
  withFiles(files: Record<string, string | Record<string, unknown>>): this;
  withFiles(relativePath: string, files: Record<string, string | Record<string, unknown>>): this;
  withFiles(
    relativePath: string | Record<string, string | Record<string, unknown>>,
    files?: Record<string, string | Record<string, unknown>>,
  ): this {
    return this.onTargetDirectory(function () {
      const targetDirectory = typeof relativePath === 'string' ? pathJoin(this.targetDirectory!, relativePath) : this.targetDirectory!;

      if (typeof relativePath !== 'string') {
        files = relativePath;
      }

      for (const [file, content] of Object.entries(files!)) {
        const resolvedFile = isAbsolute(file) ? file : resolve(targetDirectory, file);
        if (typeof content === 'string') {
          this.editor.write(resolvedFile, content);
        } else {
          const fileContent = this.editor.readJSON(resolvedFile, {});
          this.editor.writeJSON(resolvedFile, lodashMerge(fileContent, content));
        }
      }
    });
  }

  /**
   * Add .yo-rc.json to mem-fs.
   *
   * @param content
   * @returns
   */
  withYoRc(content: string | Record<string, unknown>): this {
    return this.withFiles({
      '.yo-rc.json': content,
    });
  }

  /**
   * Add a generator config to .yo-rc.json
   */
  withYoRcConfig(key: string, content: Record<string, unknown>): this {
    const yoRcContent = lodashSet({}, key, content);
    return this.withYoRc(yoRcContent);
  }

  /**
   * Commit mem-fs files.
   */
  commitFiles(): this {
    return this.onTargetDirectory(async function () {
      await this.editor.commit();
    });
  }

  /**
   * Execute callback after targetDirectory is set
   * @param callback
   * @returns
   */
  onTargetDirectory(callback: (this: this, targetDirectory: string) => any): this {
    this.assertNotBuild();
    this.onTargetDirectoryCallbacks.push(callback);
    return this;
  }

  /**
   * Execute callback after generator is ready
   * @param callback
   * @returns
   */
  onGenerator(callback: (this: this, generator: GeneratorType) => any): this {
    this.assertNotBuild();
    this.onGeneratorCallbacks.push(callback);
    return this;
  }

  /**
   * Execute callback prefore parepare
   * @param callback
   * @returns
   */
  onBeforePrepare(callback: (this: this) => void | Promise<void>): this {
    this.assertNotBuild();
    this.beforePrepareCallbacks.push(callback);
    return this;
  }

  /**
   * Execute callback after environment is ready
   * @param callback
   * @returns
   */
  onEnvironment(callback: (this: this, environment: DefaultEnvironmentApi) => any): this {
    this.assertNotBuild();
    this.onEnvironmentCallbacks.push(callback);
    return this;
  }

  async prepare() {
    if (this.beforePrepareCallbacks.length > 0) {
      for (const callback of this.beforePrepareCallbacks) {
        await callback.call(this);
      }
    }

    this.assertNotBuild();

    this.built = true;

    if (this.enterTargetDirectory) {
      this.oldCwd ??= process.cwd();
      this.changeDirectory(this.targetDirectory!);
    }

    if (!this.targetDirectory && this.settings.tmpdir !== false) {
      this.inTmpDir();
    } else if (!this.targetDirectory) {
      throw new Error('If not a temporary dir, pass the test cwd');
    }

    if (this.inDirCallbacks.length > 0) {
      const targetDirectory = path.resolve(this.targetDirectory!);
      for (const callback of this.inDirCallbacks) {
        await callback(targetDirectory);
      }
    }

    if (!this.targetDirectory) {
      throw new Error('targetDirectory is required');
    }

    if (!this.keepFsState) {
      this.memFs.each(file => {
        // What resetFileCommitStates of mem-fs-editor/state does, deprecated in mem-fs-editor 13.
        delete file.stateCleared;
        delete file.committed;
      });
    }

    this.editor = createMemFsEditor(this.memFs);

    for (const onTargetDirectory of this.onTargetDirectoryCallbacks) {
      await onTargetDirectory.call(this, this.targetDirectory);
    }
  }

  protected assertNotBuild() {
    if (this.built || this.completed) {
      throw new Error('The context is already built');
    }
  }

  /**
   * Build the generator and the environment.
   * @return {RunContext|false} this
   */

  async build(): Promise<void> {
    await this.prepare();

    const { askedQuestions, adapterOptions } = this;
    const promptCallback: DummyPromptCallback = function (answer: any, options) {
      const { question } = options;
      if (question.name) {
        askedQuestions.push({ name: question.name, answer });
      }

      return adapterOptions?.callback ? adapterOptions.callback(answer, options) : answer;
    };

    const testEnvironment = await this.helpers.createTestEnv(this.envOptions.createEnv, {
      cwd: this.settings.forwardCwd ? this.targetDirectory : undefined,
      sharedFs: this.memFs,
      force: true,
      skipCache: true,
      skipInstall: true,
      adapter: this.helpers.createTestAdapter({
        mockTracker: this.mockTracker,
        ...this.adapterOptions,
        mockedAnswers: this.answers,
        callback: promptCallback,
      }),
      ...this.envOptions,
    } as any);
    this.env = this.envCB ? ((await this.envCB(testEnvironment)) ?? testEnvironment) : testEnvironment;

    for (const onEnvironmentCallback of this.onEnvironmentCallbacks) {
      await onEnvironmentCallback.call(this, this.env);
    }

    const { namespace = typeof this.Generator === 'string' ? this.env.namespace(this.Generator) : 'gen:test' } = this.settings;
    if (typeof this.Generator === 'string' && namespace !== this.Generator) {
      // Generator is a file path, it should be registered.
      this.env.register(this.Generator, { namespace });
    } else if (typeof this.Generator !== 'string') {
      const { resolved } = this.settings;
      this.env.register(this.Generator, { namespace, resolved });
    }

    this.generator = await this.env.create(namespace, {
      generatorArgs: this.args,
      generatorOptions: {
        force: true,
        skipCache: true,
        skipInstall: true,
        ...this.options,
      },
    });

    for (const onGeneratorCallback of this.onGeneratorCallbacks) {
      await onGeneratorCallback.call(this, this.generator);
    }
  }

  /**
   * Return a promise representing the generator run process
   * @return Promise resolved on end or rejected on error
   */
  protected async toPromise(): PromiseRunResult<GeneratorType, ResultType> {
    // Run once, awaiting the context again gives the same result.
    this.environmentPromise ??= this.run();
    return this.environmentPromise;
  }

  protected _createRunResultOptions(): RunResultOptions<GeneratorType> {
    return {
      env: this.env,
      generator: this.generator,
      memFs: this.env?.sharedFs ?? this.memFs,
      settings: {
        ...this.settings,
      },
      spawnStub: this.spawnStub,
      oldCwd: this.oldCwd!,
      cwd: this.targetDirectory!,
      envOptions: this.envOptions,
      mockedGenerators: this.mockedGenerators,
      helpers: this.helpers,
      askedQuestions: this.askedQuestions,
    };
  }

  /**
   * Keeps compatibility with events
   */

  private setupEventListeners(): Promise<void | ResultType> | undefined {
    if (this.eventListenersSet) {
      return undefined;
    }

    this.eventListenersSet = true;

    this.onGenerator(generator => this.emit('ready', generator));
    this.onGenerator(generator => this.emit('generator', generator));

    return this.build().then(async () =>
      this.run()
        .catch(error => {
          if (this.listenerCount('end') === 0 && this.listenerCount('error') === 0) {
            // When there is no listeners throw a unhandled rejection.
            setImmediate(async () => {
              throw error;
            });
          } else {
            this.errored = true;
            this.emit('error', error);
          }
        })
        .finally(() => {
          this.emit('end');
        }),
    );
  }

  /**
   * Set the target directory.
   * @private
   * @param  {String} dirPath - Directory path (relative to CWD). Prefer passing an absolute
   *                            file path for predictable results
   * @return {this} run context instance
   */
  private setDir(dirPath: string, tmpdir: boolean) {
    if (this.targetDirectory) {
      this.completed = true;
      throw new Error('Test directory has already been set.');
    }

    if (tmpdir !== undefined) {
      this.settings.tmpdir = tmpdir;
    }

    this.oldCwd = this.oldCwd ?? process.cwd();

    this.targetDirectory = dirPath;
    return this;
  }

  private changeDirectory(dirPath: string) {
    try {
      process.chdir(dirPath);
    } catch (error: any) {
      this.completed = true;
      throw new Error(`${error.message} ${dirPath}`, { cause: error });
    }
  }
}

export default class RunContext<GeneratorType extends BaseGenerator = BaseGenerator, ResultType = RunResult<GeneratorType>>
  extends RunContextBase<GeneratorType, ResultType>
  implements Promise<ResultType>
{
  async then<TResult1 = ResultType, TResult2 = never>(
    onfulfilled?: ((value: ResultType) => TResult1 | PromiseLike<TResult1>) | null | undefined,
    onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null | undefined,
  ): Promise<TResult1 | TResult2> {
    return this.toPromise().then<TResult1, TResult2>(onfulfilled, onrejected);
  }

  async catch<TResult = never>(
    onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | null | undefined,
  ): Promise<ResultType | TResult> {
    return this.toPromise().catch(onrejected);
  }

  async finally(onfinally?: (() => void) | null | undefined): Promise<ResultType> {
    return this.toPromise().finally(onfinally);
  }

  get [Symbol.toStringTag](): string {
    return `RunContext`;
  }
}

export class BasicRunContext<GeneratorType extends BaseGenerator = BaseGenerator> extends RunContext<GeneratorType> {
  async run(): PromiseRunResult<any> {
    await this.prepare();
    const runResult = new RunResult(this._createRunResultOptions());
    testContext.runResult = runResult;
    return runResult;
  }
}
