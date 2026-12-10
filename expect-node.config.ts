import { defineConfig } from 'expect-node/config';

export default defineConfig({
  // The tests, not the modules of their fixtures.
  files: ['test/*.spec.ts'],
  compatibility: 'vitest',
  // The exclude replaces the default one of node, which leaves out src/test-context.ts by its name.
  coverage: { include: ['src/**/*.ts'], exclude: ['test/**'] },
});
