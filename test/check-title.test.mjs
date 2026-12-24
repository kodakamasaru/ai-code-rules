import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const CLI = fileURLToPath(new URL('../cli/check-title.mjs', import.meta.url));

const TITLES = [
  ['feat: コメント禁止の検査を足す', 0],
  ['fix(hooks): 綴り違いを止める', 0],
  ['feat!: 設定の形を変える', 0],
  ['コメント禁止の検査を足す', 1],
  ['feature: 検査を足す', 1],
  ['constructor: 検査を足す', 1],
  ['feat:検査を足す', 1],
  ['feat: ', 1],
  ['Feat: 検査を足す', 1],
  [`feat: ${'あ'.repeat(66)}`, 0],
  [`feat: ${'あ'.repeat(67)}`, 1],
  ['', 2],
];

for (const [title, expected] of TITLES) {
  test(`${['通す', '止める', '動かなかった'][expected]}：${title.slice(0, 30) || '（空）'}`, () => {
    const env = { ...process.env, PR_TITLE: title };
    const { status, stderr } = spawnSync(process.execPath, [CLI], { env, encoding: 'utf8' });
    assert.equal(status, expected, stderr);
  });
}
