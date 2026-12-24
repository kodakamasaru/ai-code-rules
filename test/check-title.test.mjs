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

const run = (title, files) => {
  const env = { ...process.env, PR_TITLE: title };
  return spawnSync(process.execPath, [CLI], { env, input: files.join('\0'), encoding: 'utf8' });
};

for (const [title, expected] of TITLES) {
  test(`${['通す', '止める', '動かなかった'][expected]}：${title.slice(0, 30) || '（空）'}`, () => {
    const { status, stderr } = run(title, ['src/a.ts']);
    assert.equal(status, expected, stderr);
  });
}

const CHANGES = [
  ['docs: 説明を直す', ['README.md', 'docs/図.png'], 0],
  ['docs: 説明を直す', ['README.md', 'src/a.ts'], 1],
  ['test: 例を足す', ['test/a.test.ts', 'cases/bad/例.yaml'], 0],
  ['test: 例を足す', ['test/a.test.ts', 'src/a.ts'], 1],
  ['test: 画面の記録を足す', ['test/e2e/a.test.ts', 'test/e2e/records/画面.md'], 0],
  ['docs: 説明を直す', ['test/e2e/records/画面.md'], 1],
  ['refactor: 分ける', ['src/a.ts', 'README.md'], 0],
  ['refactor: 分ける', ['src/a.ts', 'src/a.test.ts'], 1],
  ['feat: 足す', ['src/a.ts', 'test/a.test.ts', 'README.md'], 0],
  ['chore: 上げる', ['package.json'], 0],
  ['feat: 足す', [], 2],
];

for (const [title, files, expected] of CHANGES) {
  test(`${['通す', '止める', '動かなかった'][expected]}：${title} で ${files.join('・') || '変更なし'}`, () => {
    const { status, stderr } = run(title, files);
    assert.equal(status, expected, stderr);
  });
}
