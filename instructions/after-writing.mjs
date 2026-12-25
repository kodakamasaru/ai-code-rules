#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { INSTRUCTIONS_BANNED, README_WRITTEN } from './advice.mjs';
import { isInstructions, isReadme } from './names.mjs';

const { file_path: path } = JSON.parse(readFileSync(0, 'utf8')).tool_input;
const additionalContext = isInstructions(path) ? INSTRUCTIONS_BANNED : isReadme(path) && README_WRITTEN;
if (additionalContext) {
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext } }));
}
