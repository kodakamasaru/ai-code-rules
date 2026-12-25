#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { problemsIn } from './check.mjs';

const LATE_START_MS = 10_000;

const { cwd, tool_input: input, duration_ms: took = 0 } = JSON.parse(readFileSync(0, 'utf8'));
const startedAt = Date.now() - took - LATE_START_MS;
const git = (folder, ...args) => spawnSync('git', ['-C', folder, ...args], { encoding: 'utf8' });

const isNew = (path) => statSync(path, { throwIfNoEntry: false })?.mtimeMs >= startedAt;
const changedJustNow = () =>
  git(cwd, 'ls-files', '-mo', '--exclude-standard', '-z')
    .stdout.split('\0')
    .filter(Boolean)
    .map((path) => resolve(cwd, path))
    .filter(isNew);
const usesTheseRules = (path) => git(dirname(path), 'grep', '-q', 'ai-code-rules', '--', ':/package.json').status === 0;

const files = (input.file_path ? [input.file_path] : changedJustNow()).filter(usesTheseRules);
const additionalContext = files.length ? problemsIn(files) : '';
if (additionalContext)
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext } }));
