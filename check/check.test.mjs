import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';

const CASES = [
  { file: 'a.ts', text: '// 時間が無いので仮\nconst a = 1;', ci: 'red', asked: true },
  { file: 'a.js', text: 'const a = 1; /* 仮 */', ci: 'red', asked: true },
  { file: 'a.mjs', text: '#!/usr/bin/env node\nconst a = 1;', ci: 'green', asked: false },
  { file: 'a.tsx', text: 'export const A = () => <p>{/* 仮 */}</p>;', ci: 'red', asked: true },
  { file: 'a.css', text: '/* 仮 */\na { color: red }', ci: 'red', asked: true },
  { file: 'b.ts', text: '// https://example.com/why\nconst a = 1;', ci: 'green', asked: false },
  { file: 'c.ts', text: '/** https://example.com/why */\nconst a = 1;', ci: 'green', asked: false },
  { file: 'd.ts', text: '// https://example.com/why 回避策\nconst a = 1;', ci: 'red', asked: true },
  { file: 'e.ts', text: 'const a = "https://example.com // 文字";', ci: 'green', asked: false },
  { file: 'f.ts', text: '// @ts-expect-error\nconst a: string = 1;', ci: 'red', asked: true },
  { file: 'AGENTS.md', text: '必ず試験を流す', ci: 'green', asked: true },
  { file: 'app/CLAUDE.md', text: '必ず試験を流す', ci: 'green', asked: true },
  { file: '.claude/rules/a.md', text: '必ず試験を流す', ci: 'green', asked: true },
  { file: 'README.md', text: '必ず試験を流す', ci: 'green', asked: true },
  { file: 'docs/a.md', text: '必ず試験を流す', ci: 'green', asked: false },
];

function inProject(name, look) {
  const cwd = mkdtempSync(join(tmpdir(), 'ai-code-rules-'));
  const write = (file, text) => {
    mkdirSync(dirname(join(cwd, file)), { recursive: true });
    writeFileSync(join(cwd, file), text);
  };
  try {
    execFileSync('git', ['init', '-q'], { cwd });
    write('package.json', JSON.stringify({ devDependencies: { [name]: '*' } }));
    execFileSync('git', ['add', '.'], { cwd, stdio: 'ignore' });
    return look({ cwd, write });
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

const run = (script, options) =>
  spawnSync(process.execPath, [join(import.meta.dirname, script)], { encoding: 'utf8', ...options });

function afterWriting(cwd, tool_input) {
  const { status, stdout, stderr } = run('after-writing.mjs', {
    input: JSON.stringify({ cwd, tool_input, duration_ms: 60_000 }),
  });
  assert.equal(status, 0, stderr);
  return stdout;
}

for (const { file, text, ci, asked } of CASES) {
  test(`${file}「${text.split('\n')[0]}」は CI で ${ci}、書いた直後は${asked ? '見直させる' : '黙る'}`, () => {
    inProject('ai-code-rules', ({ cwd, write }) => {
      write(file, text);
      assert.equal(run('check.mjs', { cwd }).status, ci === 'red' ? 1 : 0);
      assert.equal(afterWriting(cwd, { file_path: join(cwd, file) }) !== '', asked);
      assert.equal(afterWriting(cwd, { command: 'シェルで書いた' }) !== '', asked);
    });
  });
}

test('この操作の前からあったファイルは、もう一度見直させない', () => {
  inProject('ai-code-rules', ({ cwd, write }) => {
    write('AGENTS.md', '必ず試験を流す');
    const before = new Date(Date.now() - 3_600_000);
    utimesSync(join(cwd, 'AGENTS.md'), before, before);
    assert.equal(afterWriting(cwd, { command: '別の事をした' }), '');
  });
});

test('決まりを使っていないプロジェクトでは黙る', () => {
  inProject('something-else', ({ cwd, write }) => {
    write('a.ts', '// 仮');
    assert.equal(afterWriting(cwd, { file_path: join(cwd, 'a.ts') }), '');
    assert.equal(afterWriting(cwd, { command: 'シェルで書いた' }), '');
  });
});
