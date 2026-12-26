import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import manifest from '../package.json' with { type: 'json' };
import { noticeFor } from './notice.ts';
import { checkedProjectAround, git, NO_COMMIT, names } from './project.ts';

type Replacing = { content?: undefined; old_string: string; new_string: string; replace_all?: boolean };
type Edit = { file_path: string } & (Replacing | { content: string });
type Before = { hook_event_name: 'PreToolUse'; tool_input: Edit };
type After = { hook_event_name: 'PostToolUse'; tool_input: { file_path?: string }; duration_ms?: number };
type Call = { session_id: string; cwd: string } & (Before | After);
type Parts = typeof import('./look.ts');

const LATE_START_MS = 10_000;
const PLUGIN = dirname(import.meta.dirname);
const INSTALL = 'npm ci --omit=dev --ignore-scripts --no-audit --no-fund --fetch-retries=0';

const [, script, firstCalledAt] = process.argv;
const calledAt = Number(firstCalledAt ?? Date.now());

function lookBefore({ tool_input: input }: Before, { lookAtEdit }: Parts) {
  const before = readFileSync(input.file_path, 'utf8').replaceAll('\r\n', '\n');
  const after =
    input.content ?? before[input.replace_all ? 'replaceAll' : 'replace'](input.old_string, () => input.new_string);
  return lookAtEdit(input.file_path, before, after);
}

function lookAfter(
  root: string,
  { tool_input: { file_path: path }, duration_ms: took = 0 }: After,
  { filesIn, look }: Parts,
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
  spawnSync(INSTALL, { cwd: PLUGIN, shell: true, windowsHide: true });
  return spawnSync(process.execPath, [script, String(calledAt)], { input, encoding: 'utf8' }).stdout;
}

async function answerTo(root: string, call: Call, input: string) {
  const { isTold, tell } = noticeFor(call.session_id);
  const { node } = manifest.engines;
  if (process.versions.node.split('.')[0] !== node)
    return tell(`Node ${node} が要る（今は ${process.version}）。node で ${node} が動くようにして、会話を開き直す`);

  const parts = await import('./look.ts').catch(() => undefined);
  if (parts) return call.hook_event_name === 'PreToolUse' ? lookBefore(call, parts) : lookAfter(root, call, parts);
  if (firstCalledAt || isTold()) return tell(`部品が入らない。${PLUGIN} で npm ci --ignore-scripts を動かして直す`);
  process.stdout.write(installAndStartOver(input));
}

const input = readFileSync(0, 'utf8');
const call: Call = JSON.parse(input);
const { hook_event_name: hookEventName } = call;
const { file_path: path } = call.tool_input;
const root = checkedProjectAround(path ? dirname(path) : call.cwd);
const isNewFile = hookEventName === 'PreToolUse' && !existsSync(call.tool_input.file_path);
if (root && !isNewFile) {
  const additionalContext = await answerTo(root, call, input).catch(
    (error) => `書いた物の検査が動かなかった。見ていないので、持ち主に伝える。\n${error.message}`,
  );
  if (additionalContext) console.log(JSON.stringify({ hookSpecificOutput: { hookEventName, additionalContext } }));
}
