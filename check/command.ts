import { readFileSync } from 'node:fs';

type Call = { cwd: string; tool_input: { command: string } };

const HEREDOC = /<<-?\s*(['"]?)(\w+)\1[^]*?\n\s*\2(?=\s|$)/g;
const QUOTED_OR_COMMENT = /"((?:\\[^]|[^"\\])*)"|'([^']*)'|(?<=^|\s)#.*/gm; // https://pubs.opengroup.org/onlinepubs/9799919799/utilities/V3_chap02.html
const CONTINUED = /[\\`^]\r?\n/g;
const REDIRECT = /(^|\s)\d*[<>].*/;
const ASSIGNMENTS = /^(\w+=\S*\s+)+/;

export const readCall = (): Call => JSON.parse(readFileSync(0, 'utf8'));

export const commandsIn = (text: string) =>
  text
    .replace(HEREDOC, '')
    .replace(QUOTED_OR_COMMENT, (_, double, single = '') => (/\s/.test(double ?? single) ? '""' : (double ?? single)))
    .replace(CONTINUED, ' ')
    .split(/[;&|()\n]+/)
    .map((command) => command.replace(REDIRECT, '').trim().replace(ASSIGNMENTS, '').replace(/["']/g, ''))
    .filter(Boolean);

export function decide(permissionDecision: 'ask' | 'deny', permissionDecisionReason: string) {
  const hookSpecificOutput = { hookEventName: 'PreToolUse', permissionDecision, permissionDecisionReason };
  console.log(JSON.stringify({ hookSpecificOutput }));
}
