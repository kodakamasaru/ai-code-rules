#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { isPersonal } from '../instructions/names.mjs';
import { ASKED_AFTER_WRITING } from './bans.mjs';

const { file_path: path } = JSON.parse(readFileSync(0, 'utf8')).tool_input;

function isFoundBy({ placesIn }) {
  try {
    return placesIn(path).length > 0;
  } catch {
    return false;
  }
}

const asked = isPersonal(path) ? [] : ASKED_AFTER_WRITING.filter(isFoundBy);
if (asked.length) {
  const additionalContext = asked.map(({ advice }) => advice).join('\n\n');
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext } }));
}
