import { readFileSync } from 'node:fs';

type Call = { cwd: string; tool_input: { command: string } };

const HEREDOC = /<<-?\s*(['"]?)(\w+)\1[^]*?\n\s*\2(?=\s|$)/g;
const QUOTED_SENTENCE = /"[^"]*\s[^"]*"|'[^']*\s[^']*'/g;
const CONTINUED = /[\\`^]\r?\n/g;
const COMMENT_OR_REDIRECT = /(^|\s)(#|\d*[<>]).*/;
const ASSIGNMENTS = /^(\w+=\S*\s+)+/;

export const readCall = (): Call => JSON.parse(readFileSync(0, 'utf8'));

export const commandsIn = (text: string) =>
  text
    .replace(HEREDOC, '')
    .replace(QUOTED_SENTENCE, '""')
    .replace(CONTINUED, ' ')
    .split(/[;&|()\n]+/)
    .map((command) => command.replace(COMMENT_OR_REDIRECT, '').trim().replace(ASSIGNMENTS, '').replace(/["']/g, ''))
    .filter(Boolean);

export function decide(permissionDecision: 'ask' | 'deny', permissionDecisionReason: string) {
  const hookSpecificOutput = { hookEventName: 'PreToolUse', permissionDecision, permissionDecisionReason };
  console.log(JSON.stringify({ hookSpecificOutput }));
}
