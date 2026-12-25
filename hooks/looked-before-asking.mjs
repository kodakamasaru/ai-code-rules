#!/usr/bin/env node
import { readFileSync } from 'node:fs';

const ONLY_READS = new Set(['web-fetch', 'claude-code-guide', 'Explore', 'statusline-setup']);
const ITEM = String.raw`[ \t]*(?:[-*+]|\d+\.)[ \t]+`;
const wrote = (name, content) =>
  new RegExp(
    String.raw`^(?:${ITEM}|[ \t]*(?:#+[ \t]+)?)\*{0,2}${name}\*{0,2}[ \t]*[：:]\*{0,2}(?:[ \t]*|[ \t]*\r?\n${ITEM})${content}`,
    'm',
  );
const URL_IN_LINE = String.raw`[^\r\n]*https?:\/\/[^\s*]`;
const WORDS = String.raw`[^\s*]`;
const LINES = [
  [
    [wrote('先に解いた人', URL_IN_LINE), wrote('調べない訳', WORDS)],
    '「先に解いた人：<URL> どう解いていたか」。同じ困り事をもう解いた人を、渡す前に調べて書く。調べるまでも無い仕事なら「調べない訳：…」',
  ],
  [
    [wrote('効いている決まり', WORDS)],
    '「効いている決まり：…」。プロジェクトの決め事の記録を引き、この仕事に効く物（道具の版・置き場・禁止・行き先）を書き写す。無ければ、引いた言葉と「無し」',
  ],
];

const { tool_input: { prompt = '', subagent_type: kind } = {} } = JSON.parse(readFileSync(0, 'utf8'));
const missing = ONLY_READS.has(kind) ? [] : LINES.filter(([ways]) => !ways.some((way) => way.test(prompt)));
if (missing.length) {
  const permissionDecisionReason = `担当への頼み文に、次の行を足す\n${missing.map(([, line]) => `- ${line}`).join('\n')}`;
  const hookSpecificOutput = { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason };
  console.log(JSON.stringify({ hookSpecificOutput }));
}
