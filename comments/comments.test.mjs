import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { bannedComments } from './comments.mjs';

function placesIn(path, text) {
  const folder = mkdtempSync(join(tmpdir(), 'ai-code-rules-'));
  try {
    writeFileSync(join(folder, path), text);
    return bannedComments(join(folder, path)).map((place) => place.slice(folder.length + 1));
  } finally {
    rmSync(folder, { recursive: true, force: true });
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
    assert.deepEqual(placesIn(path, text), [`${path}:${line}`]);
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
    assert.deepEqual(placesIn(path, text), []);
  });
}
