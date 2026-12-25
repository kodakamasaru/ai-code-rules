import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const { PreToolUse } = JSON.parse(readFileSync(join(ROOT, 'hooks/hooks.json'), 'utf8')).hooks;
const { hooks } = PreToolUse.find(({ matcher }) => matcher === 'Agent');
const REGISTERED_ARGS = hooks[0].args.map((arg) => arg.replace('${CLAUDE_PLUGIN_ROOT}', ROOT));

function missingIn(prompt, subagent_type) {
  const input = JSON.stringify({ tool_name: 'Agent', tool_input: { prompt, subagent_type } });
  const { status, stdout, stderr } = spawnSync(process.execPath, REGISTERED_ARGS, { input, encoding: 'utf8' });
  assert.equal(status, 0, stderr);
  if (!stdout) return [];
  const { permissionDecision, permissionDecisionReason } = JSON.parse(stdout).hookSpecificOutput;
  assert.equal(permissionDecision, 'deny');
  return ['先に解いた人', '効いている決まり'].filter((name) => permissionDecisionReason.includes(name));
}

const LOOKED = '先に解いた人：https://example.com/a 表にまとめていた';
const RULES = '効いている決まり：Node 26';

test('調べた跡も決まりも無い頼み文は、両方を足すように止める', () => {
  assert.deepEqual(missingIn('守りを作って'), ['先に解いた人', '効いている決まり']);
});

test('片方だけなら、足りない方だけを言って止める', () => {
  assert.deepEqual(missingIn(`作って\n${LOOKED}`), ['効いている決まり']);
  assert.deepEqual(missingIn(`作って\n${RULES}`), ['先に解いた人']);
});

test('URL の無い「先に解いた人」や、中身の無い行は、書いた事にしない', () => {
  assert.deepEqual(missingIn(`先に解いた人：たぶんいない\n${RULES}`), ['先に解いた人']);
  assert.deepEqual(missingIn(`${LOOKED}\n効いている決まり：`), ['効いている決まり']);
});

test('両方あるか、調べない訳があれば通す', () => {
  assert.deepEqual(missingIn(`作って\n${LOOKED}\n${RULES}`), []);
  assert.deepEqual(missingIn(`調べない訳：前の担当の続き\n${RULES}`), []);
});

test('頁を読むだけの担当は止めない', () => {
  assert.deepEqual(missingIn('この頁を読んで', 'web-fetch'), []);
});
