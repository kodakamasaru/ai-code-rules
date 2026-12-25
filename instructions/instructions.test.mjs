import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isInstructions, isReadme } from './names.mjs';

test('AI への頼み事のファイルを、大文字・小文字・深い場所・Windows の書き方でも見つける', () => {
  for (const name of ['AGENTS.md', 'agents.md', 'CLAUDE.md', 'CLAUDE.local.md', '.claude/rules/a/b.md'])
    for (const path of [name, `/repo/src/${name}`, `C:\\repo\\src\\${name.replaceAll('/', '\\')}`])
      assert.ok(isInstructions(path), path);
});

test('名前が似ているだけの物や、ほかの文書は、頼み事のファイルでない', () => {
  for (const path of [
    'my-agents.md',
    'agents.mjs',
    'docs/design.md',
    'agents.md/a.ts',
    '.claude/skills/a/SKILL.md',
    'README.md',
  ])
    assert.ok(!isInstructions(path), path);
});

test('README を見つける', () => {
  assert.ok(isReadme('C:\\repo\\readme.md'));
  assert.ok(!isReadme('docs/readme.md.txt'));
});
