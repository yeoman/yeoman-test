import { mock } from 'node:test';
import { TestAdapter as BaseTestAdapter, type TestAdapterOptions as BaseTestAdapterOptions } from '@yeoman/adapter/testing';

/**
 * A tracker of node:test mocks, like the global `mock` or the `t.mock` of a test context.
 */
export type MockTracker = typeof mock;

export type TestAdapterOptions = BaseTestAdapterOptions & {
  /**
   * Tracker of the spies, defaults to the global `mock` of node:test.
   */
  mockTracker?: MockTracker;
};

export class TestAdapter extends BaseTestAdapter {
  constructor({ mockTracker = mock, ...options }: TestAdapterOptions = {}) {
    super({
      spyFactory: ({ returns }) =>
        returns
          ? mockTracker.fn(
              () => {},
              () => returns,
            )
          : mockTracker.fn(),
      ...options,
    });
  }
}

export { type DummyPromptOptions, type DummyPromptCallback } from '@yeoman/adapter/testing';

export type AskedQuestions = Array<{ name: string; answer: any }>;
