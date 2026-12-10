import { setDefaultDummyParentClass } from './helpers.ts';

let GeneratorImplementation;
try {
  const GeneratorImport = await import('yeoman-generator');
  GeneratorImplementation = GeneratorImport.default ?? GeneratorImport;
  setDefaultDummyParentClass(GeneratorImplementation);
} catch {
  // ignore
}

export * from './index.ts';
export { default } from './index.ts';
