import assert from 'node:assert/strict';
import { globSync } from 'node:fs';
import { dirname } from 'node:path';
import { test } from 'node:test';

test('コードはフォルダの中にあり、同じフォルダに試験もある', () => {
  const files = globSync('**/*.?(c|m)[jt]s?(x)', { cwd: import.meta.dirname, exclude: ['node_modules/**'] });
  const isTest = (file) => /\.test\.\w+$/.test(file);
  const tested = new Set(files.filter(isTest).map(dirname));
  const code = files.filter((file) => !isTest(file));
  assert.ok(code.length);
  assert.deepEqual(
    code.filter((file) => dirname(file) === '.' || !tested.has(dirname(file))),
    [],
  );
});
