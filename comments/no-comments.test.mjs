import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const BIN = fileURLToPath(new URL('./no-comments.mjs', import.meta.url));

function run(files, args = ['.']) {
  const cwd = mkdtempSync(join(tmpdir(), 'ai-code-rules-'));
  try {
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(cwd, path)), { recursive: true });
      writeFileSync(join(cwd, path), text);
    }
    const { status, stderr } = spawnSync(process.execPath, [BIN, ...args], { cwd, encoding: 'utf8' });
    return { status, stderr };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

const BANNED = [
  ['1 行のコメント', 'a.ts', 'const a = 1;\n// 理由\n', 2],
  ['行末のコメント', 'a.mjs', 'const a = 1; // 秒\n', 1],
  ['複数行のコメント', 'a.ts', '/**\n * 言い訳\n */\nexport const a = 1;\n', 1],
  ['型の中のコメント', 'a.ts', 'type A = {\n  b: string; // 名前\n};\n', 2],
  ['JSX の中のコメント', 'a.tsx', 'export const a = (\n  <p>{/* 余白 */}</p>\n);\n', 2],
  ['検査を黙らせる印', 'a.ts', '// @ts-expect-error\nconst a: string = 1;\n', 1],
  ['URL のあとに言い訳', 'a.ts', '// https://example.com のせいで仕方なく\n', 1],
  ['URL に続けて書いた言い訳', 'a.ts', '// https://example.com/仕方なく\n', 1],
  ['実行の印に見せた言い訳', 'a.mjs', '#! 時間が無いので今はこの形\nexport const a = 1;\n', 1],
  ['CSS のコメント', 'a.css', 'a {\n  /* 余白 */\n  margin: 0;\n}\n', 2],
];

for (const [name, path, text, line] of BANNED) {
  test(`止める：${name}`, () => {
    const { status, stderr } = run({ [path]: text });
    assert.equal(status, 1, stderr);
    assert.match(stderr, new RegExp(`^${path}:${line}$`, 'm'));
  });
}

const ALLOWED = [
  ['コメントが無い', 'a.ts', 'export const a = 1;\n'],
  ['出典の URL だけ', 'a.ts', '// https://example.com/spec#limit\nexport const a = 1;\n'],
  ['複数行の URL だけ', 'a.ts', '/*\n * https://example.com/a\n * https://example.com/b\n */\nexport const a = 1;\n'],
  ['文字列の中の //', 'a.ts', "export const a = 'https://example.com // x';\n"],
  ['先頭の実行の印', 'a.mjs', '#!/usr/bin/env node\nexport const a = 1;\n'],
  ['CSS の文字列の中', 'a.css', 'a::after {\n  content: "/* x */";\n}\n'],
];

for (const [name, path, text] of ALLOWED) {
  test(`通す：${name}`, () => {
    const { status, stderr } = run({ [path]: text });
    assert.equal(status, 0, stderr);
  });
}

test('除いた場所と node_modules は見ない', () => {
  const files = { 'a.ts': 'export {};\n', 'fixtures/b.ts': '// x\n', 'node_modules/c/c.js': '// x\n' };
  assert.equal(run(files, ['.', '--exclude', 'fixtures']).status, 0);
  assert.equal(run(files).status, 1);
});

test('場所を書かなければ、全部を見る', () => {
  const files = { 'a.ts': 'export {};\n', '新しいフォルダ/b.ts': '// x\n' };
  assert.equal(run(files, []).status, 1);
  assert.equal(run(files, ['--exclude', '新しいフォルダ']).status, 0);
});

const COULD_NOT_RUN = [
  ['見るファイルが無い', { 'a.md': '# x\n' }, ['.']],
  ['場所の名前が違う', { 'a.ts': 'export {};\n' }, ['srcc']],
  ['コードとして読めない', { 'a.ts': 'const = ;\n' }, ['.']],
];

for (const [name, files, args] of COULD_NOT_RUN) {
  test(`合格にも赤にもせず、動かなかったと言う：${name}`, () => {
    const { status, stderr } = run(files, args);
    assert.equal(status, 2, stderr);
    assert.match(stderr, /動かなかった/);
  });
}
