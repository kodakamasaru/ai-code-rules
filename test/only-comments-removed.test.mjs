import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const { PreToolUse } = JSON.parse(readFileSync(join(ROOT, 'hooks/hooks.json'), 'utf8')).hooks;
const { matcher, hooks } = PreToolUse.find(({ matcher }) => matcher.includes('Edit'));
const REGISTERED_ARGS = hooks[0].args.map((arg) => arg.replace('${CLAUDE_PLUGIN_ROOT}', ROOT));

function asks(tool_name, tool_input) {
  const input = JSON.stringify({ tool_name, tool_input });
  const { status, stdout, stderr } = spawnSync(process.execPath, REGISTERED_ARGS, { input, encoding: 'utf8' });
  assert.equal(status, 0, stderr);
  if (!stdout) return false;
  const output = JSON.parse(stdout).hookSpecificOutput;
  assert.equal(output.hookEventName, 'PreToolUse');
  assert.equal(output.permissionDecision, undefined);
  assert.match(output.additionalContext, /実装を直す/);
  return true;
}

const EDITS = [
  ['コメントの行を消すだけ', '// 番号を振る\nconst id = 1;\n', 'const id = 1;\n', true],
  ['行末のコメントを消すだけ', 'const a = b // 秒\n', 'const a = b\n', true],
  ['複数行のコメントを消すだけ', '/**\n * 説明\n */\nconst a = 1;\n', 'const a = 1;\n', true],
  ['複数行のコメントの一部を消すだけ', ' * 説明\n * 続き\n', ' * 説明\n', true],
  ['コメントを消して実装も直す', '// 番号を振る\nconst id = 1;\n', 'const numbered = 1;\n', false],
  ['コメントに触れない', 'const a = 1;\n', 'const a = 2;\n', false],
  ['文字列の中の //', "const a = 'https://example.com';\n", "const a = 'https://example.org';\n", false],
  [
    'コメントを消して、文字列の中の URL も直す',
    "// 出典\nconst a = 'https://example.com';\n",
    "const a = 'https://example.org';\n",
    false,
  ],
  ['コメントを足す', 'const a = 1;\n', '// x\nconst a = 1;\n', false],
];

for (const [name, old_string, new_string, expected] of EDITS) {
  test(`${expected ? '問い返す' : '何も言わない'}：${name}`, () => {
    assert.equal(asks('Edit', { file_path: 'C:\\repo\\a.ts', old_string, new_string }), expected);
    assert.equal(asks('MultiEdit', { file_path: '/repo/a.ts', edits: [{ old_string, new_string }] }), expected);
  });
}

test('設定に書いた道具は、どれも本当に見ている', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ai-code-rules-'));
  try {
    const file_path = join(dir, 'a.ts');
    const [old_string, new_string] = ['// 番号を振る\nconst id = 1;\n', 'const id = 1;\n'];
    writeFileSync(file_path, old_string);
    const inputs = {
      Edit: { file_path, old_string, new_string },
      MultiEdit: { file_path, edits: [{ old_string, new_string }] },
      Write: { file_path, content: new_string },
    };
    assert.deepEqual(matcher.split('|').toSorted(), Object.keys(inputs).toSorted());
    for (const [tool, input] of Object.entries(inputs)) assert.equal(asks(tool, input), true, tool);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('コードでないファイルには何も言わない', () => {
  assert.equal(asks('Edit', { file_path: '/repo/README.md', old_string: '// x\n', new_string: '' }), false);
});

test('ファイルの書き直しは、前の中身と比べる', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ai-code-rules-'));
  try {
    const file_path = join(dir, 'a.ts');
    writeFileSync(file_path, '// 番号を振る\nconst id = 1;\n');
    assert.equal(asks('Write', { file_path, content: 'const id = 1;\n' }), true);
    assert.equal(asks('Write', { file_path, content: 'const numbered = 1;\n' }), false);
    assert.equal(asks('Write', { file_path: join(dir, 'new.ts'), content: 'const id = 1;\n' }), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
