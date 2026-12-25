import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const ask = { type: 'user', message: { content: '頼み' } };
const answered = { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: '1' }] } };
const uses = (name) => ({ type: 'assistant', message: { content: [{ type: 'tool_use', name }] } });
const OLD = { type: 'assistant', message: { content: [{ type: 'text', text: 'あ'.repeat(3_000_000) }] } };

const CASES = [
  { name: 'この番で送った', entries: [ask, uses('PushNotification'), answered], blocks: false },
  { name: '送っていない', entries: [ask, uses('Bash'), answered], blocks: true },
  { name: '前の番で送った', entries: [ask, uses('PushNotification'), answered, ask], blocks: true },
  { name: '2 度目', entries: [ask], again: true, blocks: false },
  { name: '長い記録', entries: [OLD, ask, uses('PushNotification'), answered], blocks: false },
  { name: '最後の行が書きかけ', entries: [ask, uses('Bash')], cut: '{"type":"assis', blocks: true },
  { name: '送った後の行が書きかけ', entries: [ask, uses('PushNotification')], cut: '{"type":"us', blocks: false },
];

for (const { name, entries, again = false, cut = '', blocks } of CASES) {
  test(`${name}なら、${blocks ? '通知を求める' : 'そのまま終わる'}`, () => {
    const folder = mkdtempSync(join(tmpdir(), 'ai-code-rules-'));
    try {
      const transcript_path = join(folder, 'a.jsonl');
      writeFileSync(transcript_path, entries.map((entry) => `${JSON.stringify(entry)}\n`).join('') + cut);
      const input = JSON.stringify({ transcript_path, stop_hook_active: again });
      const script = join(import.meta.dirname, 'notified.mjs');
      const { status, stdout, stderr } = spawnSync(process.execPath, [script], { input, encoding: 'utf8' });
      assert.equal(status, 0, stderr);
      assert.equal(stdout.includes('"block"'), blocks);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
}
