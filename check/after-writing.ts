import { execSync, spawnSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import manifest from '../package.json' with { type: 'json' };
import { checkedProjectAround } from './project.ts';

type Call = { cwd: string; tool_input: { file_path?: string }; duration_ms?: number };

const LATE_START_MS = 10_000;
const NO_COMMIT = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';
const INSTALL = 'npm ci --omit=dev --ignore-scripts --no-audit --no-fund --fetch-retries=0';

const [, script, firstCalledAt] = process.argv;
const calledAt = Number(firstCalledAt ?? Date.now());

function problemsIn(
  root: string,
  { tool_input: { file_path: path }, duration_ms: took = 0 }: Call,
  { filesIn, git, names, look }: typeof import('./look.ts'),
) {
  if (path) return look(root, filesIn(dirname(path), '--', `:(literal)${basename(path)}`)).problems;

  const startedAt = calledAt - took - LATE_START_MS;
  const before = `--before=${Math.floor(startedAt / 1000)}`;
  const lastCommit = git(root, 'rev-list', '-1', '--ignore-missing', before, 'HEAD').trim() || NO_COMMIT;
  const changed = new Set([
    ...names(git(root, 'diff', '--name-only', '-z', lastCommit)),
    ...names(git(root, 'ls-files', '-oz', '--exclude-standard')),
  ]);
  const isNew = (file: string) => (statSync(join(root, file), { throwIfNoEntry: false })?.mtimeMs ?? 0) >= startedAt;
  const files = filesIn(root, '--exclude-standard', '--', ':/').filter((file) => changed.has(file) && isNew(file));
  return look(root, files).problems;
}

function installAndStartOver(input: string) {
  execSync(INSTALL, { cwd: dirname(dirname(script)), stdio: 'pipe' });
  const again = spawnSync(process.execPath, [script, String(calledAt)], {
    input,
    stdio: ['pipe', 'inherit', 'inherit'],
  });
  process.exitCode = again.status;
}

try {
  const input = readFileSync(0, 'utf8');
  const call: Call = JSON.parse(input);
  const root = checkedProjectAround(call.tool_input.file_path ? dirname(call.tool_input.file_path) : call.cwd);
  if (root) {
    if (process.versions.node.split('.')[0] !== manifest.engines.node)
      throw new Error(`Node ${manifest.engines.node} で動かす。今は ${process.version}`);
    const parts = await import('./look.ts').catch((error) => {
      if (firstCalledAt) throw error;
    });
    const additionalContext = parts ? problemsIn(root, call, parts) : installAndStartOver(input);
    if (additionalContext)
      console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext } }));
  }
} catch (error) {
  console.error(
    `書いた物の検査が動かなかった。見ていないので、持ち主に伝える。\n${error instanceof Error ? error.message : error}`,
  );
  process.exitCode = 2;
}
