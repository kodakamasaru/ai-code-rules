import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { test } from 'node:test';

const INSTALLED = join(import.meta.dirname, '../../node_modules');

for (const path of globSync('*.{js,wasm}', { cwd: import.meta.dirname })) {
  test(`${path} は、package.json で決めた版の部品と同じ`, () => {
    const [original] = globSync(`{web-,}tree-sitter*/${basename(path)}`, { cwd: INSTALLED });
    assert.ok(original, 'npm ci を流す');
    assert.ok(
      readFileSync(join(import.meta.dirname, path)).equals(readFileSync(join(INSTALLED, original))),
      `node_modules/${original} を check/parsers に写す`,
    );
  });
}
