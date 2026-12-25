#!/usr/bin/env node
import { execSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import manifest from '../package.json' with { type: 'json' };

const LATE_START_MS = 10_000;
const NO_COMMIT = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';
const INSTALL = 'npm ci --omit=dev --ignore-scripts --no-audit --no-fund --fetch-retries=0';

const [, script, firstCalledAt] = process.argv;
const calledAt = Number(firstCalledAt ?? Date.now());

function projectAround(folder) {
  if (existsSync(join(folder, '.git'))) return folder;
  return dirname(folder) === folder ? undefined : projectAround(dirname(folder));
}

function isCheckedByCi(project) {
  const workflows = join(project, '.github/workflows');
  if (!existsSync(workflows)) return false;
  const files = readdirSync(workflows).filter((file) => /\.ya?ml$/.test(file));
  return files.some((file) => readFileSync(join(workflows, file), 'utf8').includes('ai-code-rules'));
}

function problemsIn(root, { tool_input: { file_path: path }, duration_ms: took = 0 }, parts) {
  const { filesIn, git, names, look } = parts;
  if (path) return look(root, filesIn(dirname(path), '--', `:(literal)${basename(path)}`)).problems;

  const startedAt = calledAt - took - LATE_START_MS;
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

function installAndStartOver(input) {
  execSync(INSTALL, { cwd: dirname(dirname(script)), stdio: 'pipe' });
  const again = spawnSync(process.execPath, [script, calledAt], { input, stdio: ['pipe', 'inherit', 'inherit'] });
  process.exitCode = again.status;
}

try {
  const input = readFileSync(0, 'utf8');
  const call = JSON.parse(input);
  const root = projectAround(call.tool_input.file_path ? dirname(call.tool_input.file_path) : call.cwd);
  if (root && isCheckedByCi(root)) {
    if (process.versions.node.split('.')[0] !== manifest.engines.node)
      throw new Error(`Node ${manifest.engines.node} で動かす。今は ${process.version}`);
    const parts = await import('./look.mjs').catch((error) => {
      if (firstCalledAt) throw error;
    });
    const additionalContext = parts ? problemsIn(root, call, parts) : installAndStartOver(input);
    if (additionalContext)
      console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext } }));
  }
} catch (error) {
  console.error(`書いた物の検査が動かなかった。見ていないので、持ち主に伝える。\n${error.message}`);
  process.exitCode = 2;
}
