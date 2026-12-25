import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const CHECK = fileURLToPath(new URL('./check.mjs', import.meta.url));
const FOLDERS = ['a/b', 'node_modules', '.git', '.claude'];
const BANNED = Object.fromEntries(
  FOLDERS.flatMap((folder) => [
    [`${folder}/x.mjs`, '// x\n'],
    [`${folder}/AGENTS.md`, ''],
  ]),
);

function run(files, args = []) {
  const cwd = mkdtempSync(join(tmpdir(), 'ai-code-rules-'));
  try {
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(cwd, path)), { recursive: true });
      writeFileSync(join(cwd, path), text);
    }
    const { status, stderr } = spawnSync(process.execPath, [CHECK, ...args], { cwd, encoding: 'utf8' });
    return { status, stderr, places: stderr.split('\n').filter((line) => /^[\w./]+(?::\d+)?$/.test(line)) };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

test('場所を書かなければ、人の物でない所のほかは全部を、全部の決まりで見て、決まりごとの直し方を添えて赤にする', () => {
  const { status, stderr, places } = run(BANNED);
  assert.equal(status, 1);
  assert.deepEqual(places, ['.claude/x.mjs:1', 'a/b/x.mjs:1', '.claude/AGENTS.md', 'a/b/AGENTS.md']);
  assert.match(stderr, /2 件\nコメント禁止[\s\S]*2 件\nAI への頼み事のファイルは置かない/);
});

test('除いた場所は見ない。何も無ければ緑', () => {
  const { status, stderr } = run({ ...BANNED, 'a.mjs': '' }, ['--exclude', 'a', '--exclude', '.claude']);
  assert.deepEqual({ status, stderr }, { status: 0, stderr: '' });
});

for (const [name, files, args] of [
  ['場所の名前が違う', BANNED, ['無い']],
  ['見るファイルが無い', {}, []],
  ['コードとして読めない', { 'a.ts': 'const = ;\n' }, []],
]) {
  test(`緑にも赤にもせず、動かなかったと言う：${name}`, () => {
    const { status, stderr } = run(files, args);
    assert.equal(status, 2, stderr);
    assert.match(stderr, /^動かなかった/);
  });
}
