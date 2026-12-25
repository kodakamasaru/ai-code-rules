import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const { PostToolUse } = JSON.parse(readFileSync(join(ROOT, 'hooks/hooks.json'), 'utf8')).hooks;
const [{ matcher, hooks }] = PostToolUse;
const REGISTERED_ARGS = hooks[0].args.map((arg) => arg.replace('${CLAUDE_PLUGIN_ROOT}', ROOT));

function check(name) {
  const cwd = mkdtempSync(join(tmpdir(), 'ai-code-rules-'));
  try {
    if (name) {
      mkdirSync(dirname(join(cwd, name)), { recursive: true });
      writeFileSync(join(cwd, name), '# x\n');
    }
    return spawnSync(process.execPath, [join(ROOT, 'instructions/no-instructions.mjs')], { cwd, encoding: 'utf8' });
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

function askedAfter(file_path) {
  const input = JSON.stringify({ tool_name: 'Write', tool_input: { file_path } });
  const { status, stdout, stderr } = spawnSync(process.execPath, REGISTERED_ARGS, { input, encoding: 'utf8' });
  assert.equal(status, 0, stderr);
  return stdout ? JSON.parse(stdout) : null;
}

for (const name of ['AGENTS.md', 'agents.md', 'CLAUDE.md', 'CLAUDE.local.md', '.claude/rules/a/b.md']) {
  test(`赤にして、1 文ずつ分けさせる：${name}`, () => {
    const { status, stderr } = check(name);
    assert.equal(status, 1, stderr);
    assert.match(stderr, new RegExp(`^${name}$`, 'm'));
    assert.match(stderr, /1 文ずつ分ける/);
  });
  test(`書くのは止めず、書いた後に見直させる：${name}`, () => {
    const { hookSpecificOutput, ...others } = askedAfter(`C:\\repo\\src\\${name}`);
    assert.deepEqual(others, {});
    assert.equal(hookSpecificOutput.hookEventName, 'PostToolUse');
    assert.match(hookSpecificOutput.additionalContext, /頼み事のファイルは置かない/);
  });
}

test('README は赤にせず、書いた後に見直させる', () => {
  assert.equal(check('README.md').status, 0);
  assert.match(askedAfter('/repo/README.md').hookSpecificOutput.additionalContext, /README を書いた/);
});

test('名前が似ているだけの物や、ほかの文書には何も言わない', () => {
  for (const path of ['/repo/my-agents.md', '/repo/agents.mjs', '/repo/docs/design.md', '/agents.md/a.ts'])
    assert.equal(askedAfter(path), null, path);
  assert.equal(check('my-agents.md').status, 0);
  assert.equal(check('.claude/skills/a/SKILL.md').status, 0);
});

test('プロジェクトの外の、個人の設定には何も言わない', () => {
  assert.equal(askedAfter(join(homedir(), '.claude', 'CLAUDE.md')), null);
});

test('見るファイルが無ければ、動かなかったと言う', () => {
  assert.equal(check(null).status, 2);
});

test('書く道具を全部見ている', () => {
  assert.deepEqual(matcher.split('|').toSorted(), ['Edit', 'MultiEdit', 'Write']);
});
