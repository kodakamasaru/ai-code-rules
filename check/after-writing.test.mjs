import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const { PostToolUse } = JSON.parse(readFileSync(join(ROOT, 'hooks/hooks.json'), 'utf8')).hooks;
const [{ matcher, hooks }] = PostToolUse;
const REGISTERED_ARGS = hooks[0].args.map((arg) => arg.replace('${CLAUDE_PLUGIN_ROOT}', ROOT));

function askedAfter(file_path) {
  const input = JSON.stringify({ tool_name: 'Write', tool_input: { file_path } });
  const { status, stdout, stderr } = spawnSync(process.execPath, REGISTERED_ARGS, { input, encoding: 'utf8' });
  assert.deepEqual({ status, stderr }, { status: 0, stderr: '' });
  if (!stdout) return '';
  const { hookSpecificOutput, ...others } = JSON.parse(stdout);
  assert.deepEqual(others, {}, '書くのは止めない');
  assert.equal(hookSpecificOutput.hookEventName, 'PostToolUse');
  return hookSpecificOutput.additionalContext;
}

function askedAfterCode(text) {
  const folder = mkdtempSync(join(tmpdir(), 'ai-code-rules-'));
  try {
    const path = join(folder, 'a.ts');
    writeFileSync(path, text);
    return askedAfter(path);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

test('書いた直後に、書いた物に合う見直しを促す', () => {
  assert.match(askedAfterCode('// 仕方なく\nexport const a = 1;\n'), /^コメント禁止/);
  assert.match(askedAfter('C:\\repo\\AGENTS.md'), /^AI への頼み事のファイルは置かない/);
  assert.match(askedAfter('/repo/README.md'), /^README を書いた/);
});

test('促す物が無い時、書きかけで読めない時、個人の設定には、何も言わない', () => {
  assert.equal(askedAfterCode('// https://example.com/spec\nexport const a = 1;\n'), '');
  assert.equal(askedAfterCode('// x\nconst = ;\n'), '');
  assert.equal(askedAfter('/repo/docs/design.md'), '');
  assert.equal(askedAfter(join(homedir(), '.claude', 'CLAUDE.md')), '');
});

test('書く道具を全部見ている', () => {
  assert.deepEqual(matcher.split('|').toSorted(), ['Edit', 'MultiEdit', 'Write']);
});
