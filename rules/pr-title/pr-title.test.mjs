import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { promisify } from 'node:util';

const workflow = readFileSync(new URL('../../.github/workflows/rules.yml', import.meta.url), 'utf8');
const [, headerPattern] = workflow.match(/headerPattern: '(.+)'/);
const [, types] = workflow.match(/types: \|\n((?: {12}\w+\n)+)/);
const compareWithFiles = workflow.split('run: |\n').at(-1);

const CASES = [
  ['feat: コメント禁止の検査を足す', ['src/a.ts'], 'green'],
  ['fix(hooks): 綴り違いを止める', ['src/a.ts'], 'green'],
  ['feat!: 設定の形を変える', ['src/a.ts'], 'green'],
  ['コメント禁止の検査を足す', ['src/a.ts'], 'red'],
  ['feature: 検査を足す', ['src/a.ts'], 'red'],
  ['constructor: 検査を足す', ['src/a.ts'], 'red'],
  ['feat:検査を足す', ['src/a.ts'], 'red'],
  ['feat: ', ['src/a.ts'], 'red'],
  ['Feat: 検査を足す', ['src/a.ts'], 'red'],
  [`feat: ${'あ'.repeat(66)}`, ['src/a.ts'], 'green'],
  [`feat: ${'あ'.repeat(67)}`, ['src/a.ts'], 'red'],
  ['', ['src/a.ts'], 'red'],
  ['docs: 説明を直す', ['README.md', 'docs/図.png'], 'green'],
  ['docs: 説明を直す', ['README.md', 'src/a.ts'], 'red'],
  ['docs: 説明を直す', ['test/e2e/records/画面.md'], 'red'],
  ['docs: コードを文書の場所へ移す', ['docs/a.md（前は src/a.ts）'], 'red'],
  ['test: 例を足す', ['test/a.test.ts', 'cases/bad/例.yaml'], 'green'],
  ['test: 例を足す', ['test/a.test.ts', 'src/a.ts'], 'red'],
  ['test: 画面の記録を足す', ['test/e2e/a.test.ts', 'test/e2e/records/画面.md'], 'green'],
  ['refactor: 分ける', ['src/a.ts', 'README.md'], 'green'],
  ['refactor: 分ける', ['src/a.ts', 'src/a.test.ts'], 'red'],
  ['feat: 足す', ['src/a.ts', 'test/a.test.ts', 'README.md'], 'green'],
  ['chore: 上げる', ['package.json'], 'green'],
  ['feat: ファイルの一覧を読めない', undefined, 'stopped'],
];

async function compare(type, files) {
  const github = createServer((_, response) => {
    response.writeHead(files ? 200 : 500, { 'content-type': 'application/json' });
    const asGitHub = (file) => file.match(/^(?<filename>[^（]+)(?:（前は (?<previous_filename>.+)）)?$/).groups;
    response.end(JSON.stringify(files?.map(asGitHub) ?? {}));
  }).listen(0, '127.0.0.1');
  await once(github, 'listening');
  const FILES = `http://127.0.0.1:${github.address().port}/files`;
  const env = { ...process.env, GH_TOKEN: 'a', TYPE: type, FILES, COMPARE: compareWithFiles };
  try {
    await promisify(execFile)('bash', ['-e', '-c', 'eval "$COMPARE"'], { env });
    return 'green';
  } catch (error) {
    console.error(error.stderr);
    return error.stdout.startsWith('::error::') ? 'red' : 'stopped';
  } finally {
    github.close();
  }
}

for (const [title, files, result] of CASES) {
  test(`${title.slice(0, 30) || '（空の題名）'} で ${files?.join('・')} は ${result}`, async () => {
    const type = title.match(headerPattern)?.[1];
    assert.equal(types.split(/\s+/).includes(type) ? await compare(type, files) : 'red', result);
  });
}
