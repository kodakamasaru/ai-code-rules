#!/usr/bin/env node
import { readFileSync } from 'node:fs';

const ONLY_READS = new Set(['web-fetch', 'claude-code-guide', 'Explore', 'statusline-setup']);
const LINES = [
  [
    /^先に解いた人[：:].*https?:\/\/\S+|^調べない訳[：:]\s*\S/m,
    '「先に解いた人：<URL> どう解いていたか」。同じ困り事をもう解いた人を、渡す前に調べて書く。調べるまでも無い仕事なら「調べない訳：…」',
  ],
  [
    /^効いている決まり[：:]\s*\S/m,
    '「効いている決まり：…」。プロジェクトの決め事の記録を引き、この仕事に効く物（道具の版・置き場・禁止・行き先）を書き写す。無ければ、引いた言葉と「無し」',
  ],
];

const { tool_input: { prompt = '', subagent_type: kind } = {} } = JSON.parse(readFileSync(0, 'utf8'));
const missing = ONLY_READS.has(kind) ? [] : LINES.filter(([has]) => !has.test(prompt));
if (missing.length) {
  const permissionDecisionReason = `担当への頼み文に、次の行を足す\n${missing.map(([, line]) => `- ${line}`).join('\n')}`;
  const hookSpecificOutput = { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason };
  console.log(JSON.stringify({ hookSpecificOutput }));
}
