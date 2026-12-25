import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const SCRIPT = `
import { report } from '${new URL('./report.mjs', import.meta.url)}';
import { filesAsked } from '${new URL('./walk.mjs', import.meta.url)}';
report(filesAsked, '直し方');`;

function run(args) {
  const cwd = mkdtempSync(join(tmpdir(), 'ai-code-rules-'));
  try {
    for (const folder of ['a/b', 'node_modules', '.git', '.claude']) {
      mkdirSync(join(cwd, folder), { recursive: true });
      writeFileSync(join(cwd, folder, 'x.md'), '');
    }
    const options = { cwd, encoding: 'utf8' };
    const { status, stderr } = spawnSync(
      process.execPath,
      ['--input-type=module', '-e', SCRIPT, '--', ...args],
      options,
    );
    return { status, lines: stderr.trim().split('\n') };
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

test('場所を書かなければ、人の物でない所のほかは、隠れたフォルダも深い所も全部見て、直し方を添えて赤にする', () => {
  assert.deepEqual(run([]), { status: 1, lines: ['.claude/x.md', 'a/b/x.md', '2 件', '直し方'] });
});

test('除いた場所は見ない。何も無ければ緑', () => {
  assert.deepEqual(run(['--exclude', 'a', '--exclude', '.claude']), { status: 0, lines: [''] });
});

test('無い場所なら、緑にも赤にもせず、動かなかったと言う', () => {
  const { status, lines } = run(['無い']);
  assert.equal(status, 2);
  assert.match(lines[0], /^動かなかった/);
});
