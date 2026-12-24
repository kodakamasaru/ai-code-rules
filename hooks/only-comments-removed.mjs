#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs';
import { ONLY_COMMENTS_REMOVED } from '../src/advice.mjs';

const SCRIPT_OR_STYLE = /\.(?:[cm]?[jt]sx?|css)$/;
const STRING_OR_COMMENT =
  /(?<string>"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\[\s\S]|[^`\\])*`)|\/\*[\s\S]*?\*\/|\/\/[^\n]*|^[ \t]*\*[^\n]*/gm;

function split(text) {
  let comments = 0;
  const code = text.replace(STRING_OR_COMMENT, (match, string) => {
    if (string !== undefined) return match;
    comments += 1;
    return '';
  });
  return { comments, code: code.replace(/\s+/g, ' ').trim() };
}

function onlyDropsComments([before, after]) {
  const [old, next] = [split(before), split(after)];
  return next.comments < old.comments && next.code === old.code;
}

function changesOf({ tool_name: tool, tool_input: input }) {
  if (tool === 'Edit') return [[input.old_string, input.new_string]];
  if (tool === 'MultiEdit') return input.edits.map((edit) => [edit.old_string, edit.new_string]);
  if (tool === 'Write' && existsSync(input.file_path)) return [[readFileSync(input.file_path, 'utf8'), input.content]];
  return [];
}

const event = JSON.parse(readFileSync(0, 'utf8'));
if (SCRIPT_OR_STYLE.test(event.tool_input.file_path) && changesOf(event).some(onlyDropsComments)) {
  const hookSpecificOutput = { hookEventName: 'PreToolUse', additionalContext: ONLY_COMMENTS_REMOVED };
  console.log(JSON.stringify({ hookSpecificOutput }));
}
