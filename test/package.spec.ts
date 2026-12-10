import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const packageJson = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

const packageName = (specifier: string) =>
  specifier
    .split('/')
    .slice(0, specifier.startsWith('@') ? 2 : 1)
    .join('/');

describe('package.json', () => {
  it('requires the packages that dist imports statically', () => {
    const distDirectory = join(root, 'dist');
    const imported = new Set<string>();
    for (const file of readdirSync(distDirectory).filter(file => file.endsWith('.js'))) {
      const source = readFileSync(join(distDirectory, file), 'utf8');
      for (const [, fromSpecifier, sideEffectSpecifier] of source.matchAll(
        /^\s*(?:import|export)\s[^;]*?\sfrom\s*["']([^"']+)["']|^\s*import\s*["']([^"']+)["']/gm,
      )) {
        const specifier = fromSpecifier ?? sideEffectSpecifier;
        if (!specifier.startsWith('.') && !specifier.startsWith('node:')) {
          imported.add(packageName(specifier));
        }
      }
    }

    const { dependencies = {}, peerDependencies = {}, peerDependenciesMeta = {} } = packageJson;
    const required = new Set([
      ...Object.keys(dependencies),
      ...Object.keys(peerDependencies).filter(name => !peerDependenciesMeta[name]?.optional),
    ]);
    expect(imported.size).toBeGreaterThan(0);
    expect([...imported].filter(name => !required.has(name))).toEqual([]);
  });
});
