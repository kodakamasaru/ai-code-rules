import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { test } from 'node:test';

const files = readdirSync(import.meta.dirname, { recursive: true })
  .map((path) => path.replaceAll('\\', '/'))
  .filter((path) => path.endsWith('.mjs') && !path.startsWith('node_modules/') && path.includes('/'));
const boxesOf = (paths) => [...new Set(paths.map((path) => dirname(path)))].toSorted();

test('コードのあるフォルダには、その試験もある', () => {
  const tests = files.filter((path) => path.endsWith('.test.mjs'));
  const code = files.filter((path) => !path.endsWith('.test.mjs'));
  assert.ok(code.length > 0);
  assert.deepEqual(boxesOf(code), boxesOf(tests));
});
