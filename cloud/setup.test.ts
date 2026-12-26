import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import manifest from '../package.json' with { type: 'json' };

const REPO = join(import.meta.dirname, '..');
const read = (file: string) => readFileSync(join(REPO, file), 'utf8');

test('README の貼る 1 行が指す台本は、このリポジトリにある', () => {
  const [, script] = read('README.md').match(/`curl .*https:\/\/raw\.\S+\/ai-code-rules\/main\/(\S+) /) ?? [];
  assert.ok(script);
  assert.ok(existsSync(join(REPO, script)));
});

test('クラウドに入れる Node は、package.json が求める版', () => {
  assert.match(read('cloud/setup.ts'), new RegExp(`NODE = 'v${manifest.engines.node}\\.`));
});
