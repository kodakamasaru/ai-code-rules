#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { checkedProjectAround } from './project.mjs';

const {
  file_path: path,
  content,
  old_string,
  new_string,
  replace_all,
} = JSON.parse(readFileSync(0, 'utf8')).tool_input;

if (existsSync(path) && checkedProjectAround(dirname(path))) {
  const { onlyDropsComments } = await import('./look.mjs');
  const { COMMENTS_DROPPED: additionalContext } = await import('./rules.mjs');
  const before = readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
  const after = content ?? before[replace_all ? 'replaceAll' : 'replace'](old_string, () => new_string);
  if (onlyDropsComments(path, before, after))
    console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext } }));
}
