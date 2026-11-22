import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';

const require = createRequire(import.meta.url);
const ts = require('typescript');
const sourceRoot = resolve('src') + sep;
const previousLoader = require.extensions['.ts'];

// Exercise actual app modules with the project's installed compiler, without generated files.
require.extensions['.ts'] = (module, filename) => {
  if (!filename.startsWith(sourceRoot)) {
    if (previousLoader) return previousLoader(module, filename);
    throw new Error(`Unexpected TypeScript test import: ${filename}`);
  }
  const result = ts.transpileModule(readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    fileName: filename,
  });
  module._compile(result.outputText, filename);
};

export function loadTypescript(path) {
  return require(resolve(path));
}
