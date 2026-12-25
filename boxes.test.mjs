import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';

const ROOT = import.meta.dirname;
const files = readdirSync(ROOT, { recursive: true })
  .map((path) => path.replaceAll('\\', '/'))
  .filter((path) => path.endsWith('.mjs') && !path.startsWith('node_modules/'));
const code = files.filter((path) => !path.endsWith('.test.mjs'));
const boxes = [...new Set(code.map((path) => dirname(path)))];

test('コードは、決まりごとの箱の中にある', () => {
  assert.ok(boxes.length > 0);
  assert.ok(!boxes.includes('.'));
});

test('箱には、コードの試験と短い説明もある', () => {
  for (const box of boxes) {
    assert.ok(
      files.some((path) => dirname(path) === box && path.endsWith('.test.mjs')),
      `${box} に試験が無い`,
    );
    assert.ok(existsSync(join(ROOT, box, 'AGENTS.md')), `${box} に AGENTS.md が無い`);
  }
});
