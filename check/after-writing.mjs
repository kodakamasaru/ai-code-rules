#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

const LATE_START_MS = 10_000;
const NO_COMMIT = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';

const isCheckedByCi = (folder) =>
  spawnSync('git', ['-C', folder, 'grep', '-q', 'ai-code-rules', '--', ':/.github/workflows']).status === 0;

async function lookAfter({ cwd, tool_input: { file_path: path }, duration_ms: took = 0 }) {
  const folder = path ? dirname(path) : cwd;
  if (!isCheckedByCi(folder)) return '';
  const { filesIn, git, names, look, rootOf } = await import('./look.mjs');
  const root = rootOf(folder);
  if (path) return look(root, filesIn(folder, '--', `:(literal)${basename(path)}`)).problems;

  const startedAt = Date.now() - took - LATE_START_MS;
  const before = `--before=${Math.floor(startedAt / 1000)}`;
  const lastCommit = git(root, 'rev-list', '-1', '--ignore-missing', before, 'HEAD').trim() || NO_COMMIT;
  const changed = new Set([
    ...names(git(root, 'diff', '--name-only', '-z', lastCommit)),
    ...names(git(root, 'ls-files', '-oz', '--exclude-standard')),
  ]);
  const isNew = (file) => statSync(join(root, file), { throwIfNoEntry: false })?.mtimeMs >= startedAt;
  const files = filesIn(root, '--exclude-standard', '--', ':/').filter((file) => changed.has(file) && isNew(file));
  return look(root, files).problems;
}

try {
  const additionalContext = await lookAfter(JSON.parse(readFileSync(0, 'utf8')));
  if (additionalContext)
    console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext } }));
} catch (error) {
  console.error(`書いた物の検査が動かなかった。見ていないので、持ち主に伝える。\n${error.message}`);
  process.exitCode = 2;
}
