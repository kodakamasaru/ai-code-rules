import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { asksBeforeWriting, inProject, tryCases } from '../../check/trial.ts';

const EXCUSE = '// 時間が無いので仮\nconst a = 1;';
tryCases([
  { file: 'a.ts', text: EXCUSE, ci: 'red', asked: true },
  { file: 'a.js', text: 'const a = 1; /* 仮 */', ci: 'red', asked: true },
  { file: 'a.mjs', text: '#!/usr/bin/env node\nconst a = 1;', ci: 'green', asked: false },
  { file: 'b.mjs', text: '#! 仮\nconst a = 1;', ci: 'red', asked: true },
  { file: 'a.tsx', text: 'export const A = () => <p>{/* 仮 */}</p>;', ci: 'red', asked: true },
  { file: 'a.css', text: '/* 仮 */\na { color: red }', ci: 'red', asked: true },
  { file: 'b.ts', text: '// https://example.com/why\nconst a = 1;', ci: 'green', asked: false },
  { file: 'c.ts', text: '/** https://example.com/why */\nconst a = 1;', ci: 'green', asked: false },
  { file: 'd.ts', text: '// https://example.com/why 回避策\nconst a = 1;', ci: 'red', asked: true },
  { file: 'e.ts', text: 'const a = "https://example.com // 文字";', ci: 'green', asked: false },
  { file: 'f.ts', text: '// @ts-expect-error\nconst a: string = 1;', ci: 'red', asked: true },
  { file: 'g.ts', text: '// ast-grep-ignore\n\n// 仮\nconst a = 1;', ci: 'red', asked: true },
  { file: 'h.ts', text: '// ast-grep-ignore: no-comments\n\n// 仮\nconst a = 1;', ci: 'red', asked: true },
]);

const COMMENTED = '// 番号を振る\nconst id = 1;\n/*\n * 続き\n */\nconst a = "// 文字";';
const EDITS: [string, string, string, boolean][] = [
  ['1 行のコメントを消すだけなら、問い返す', '// 番号を振る\n', '', true],
  ['複数行のコメントの一部を消すだけなら、問い返す', ' * 続き\n', '', true],
  ['コメントを消して実装も直したら、黙る', '// 番号を振る\nconst id', 'const numbered', false],
  ['コメントを出典の URL に替えたら、黙る', '// 番号を振る', '// https://a.example', false],
  ['文字列の中の // を消したら、黙る', '// 文字', '', false],
];
for (const [name, old_string, new_string, asked] of EDITS) {
  test(name, () => {
    inProject(({ cwd, write }) => {
      write('a.ts', COMMENTED.replaceAll('\n', '\r\n'));
      const file_path = join(cwd, 'a.ts');
      assert.equal(asksBeforeWriting({ file_path, old_string, new_string }), asked);
      assert.equal(asksBeforeWriting({ file_path, content: COMMENTED.replace(old_string, new_string) }), asked);
    });
  });
}
