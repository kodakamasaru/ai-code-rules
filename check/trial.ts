import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import config from '../hooks/hooks.json' with { type: 'json' };
import { projectAround } from './project.ts';

type Write = (file: string, text: string | Buffer) => void;
export type Project = { cwd: string; write: Write; git: (...args: string[]) => void; commit: (date?: Date) => void };
type Asked = boolean | 'stopped';
type Case = { file: string; text: string | Buffer; ci: keyof typeof EXIT; asked: Asked };

export const EXIT = { green: 0, red: 1, stopped: 2 };
export const AN_HOUR_AGO = new Date(Date.now() - 3_600_000);

export function inFolder(look: (project: Project) => void) {
  const cwd = mkdtempSync(join(tmpdir(), 'ai-code-rules-'));
  const write: Write = (file, text) => {
    mkdirSync(dirname(join(cwd, file)), { recursive: true });
    writeFileSync(join(cwd, file), text);
  };
  const git = (...args: string[]) => {
    execFileSync('git', args, { cwd, stdio: 'ignore' });
  };
  const commit = (date = new Date()) => {
    git('add', '--all', '--force');
    const env = { ...process.env, GIT_AUTHOR_DATE: date.toISOString(), GIT_COMMITTER_DATE: date.toISOString() };
    const who = ['-c', 'user.name=a', '-c', 'user.email=a@example.com'];
    execFileSync('git', [...who, 'commit', '--quiet', '--message', 'a'], { cwd, env });
  };
  try {
    look({ cwd, write, git, commit });
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

export function inProject(look: (project: Project) => void) {
  inFolder((project) => {
    project.git('init', '--quiet');
    project.write('.gitattributes', 'made/** linguist-generated');
    project.write('.github/workflows/rules.yml', 'uses: kodakamasaru/ai-code-rules/.github/workflows/rules.yml@a');
    project.write('seen.ts', 'const a = 1;');
    project.commit(AN_HOUR_AGO);
    utimesSync(join(project.cwd, 'seen.ts'), AN_HOUR_AGO, AN_HOUR_AGO);
    look(project);
  });
}

export const PLUGIN = dirname(import.meta.dirname);
export const ci = (cwd: string, plugin = PLUGIN) =>
  spawnSync(process.execPath, [join(plugin, 'check/check.ts')], { cwd }).status;

type Handler = { command: string; args?: string[] };
export function placed(file: string, plugin = PLUGIN) {
  const handlers = Object.values(config.hooks).flatMap((groups) => groups.flatMap(({ hooks }) => hooks as Handler[]));
  const handler = handlers.find(({ args }) => args?.at(-1) === `\${CLAUDE_PLUGIN_ROOT}/${file}`);
  assert.equal(handler?.command, 'node', `hooks.json が ${file} を node で呼んでいない`);
  return (handler?.args ?? []).map((arg) => arg.replace('${CLAUDE_PLUGIN_ROOT}', plugin));
}

export const runHook = (
  file: string,
  input: object,
  env: Record<string, string> = {},
  plugin = PLUGIN,
  cwd = process.cwd(),
) =>
  spawnSync(process.execPath, placed(file, plugin), {
    cwd,
    input: JSON.stringify(input),
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });

function said(hook_event_name: string, cwd: string, tool_input: Record<string, string>, plugin?: string) {
  const call = { hook_event_name, session_id: 'a', cwd, tool_input, duration_ms: 60_000 };
  const data = { CLAUDE_PLUGIN_DATA: join(projectAround(cwd) ?? cwd, '.git') };
  const { status, stdout, stderr } = runHook('check/hook.ts', call, data, plugin);
  assert.equal(status, 0, stderr);
  return stdout ? String(JSON.parse(stdout).hookSpecificOutput.additionalContext) : '';
}

export const saidAfterWriting = (cwd: string, tool_input: Record<string, string>, plugin?: string) =>
  said('PostToolUse', cwd, tool_input, plugin);
export const saidBeforeWriting = (tool_input: Record<string, string>, plugin?: string) =>
  said('PreToolUse', dirname(tool_input.file_path), tool_input, plugin);

export function afterWriting(cwd: string, tool_input: Record<string, string>, plugin?: string): Asked {
  const answer = saidAfterWriting(cwd, tool_input, plugin);
  return answer.includes('検査が動かなかった') ? 'stopped' : answer !== '';
}

export const asksBeforeWriting = (tool_input: Record<string, string>, plugin?: string) =>
  saidBeforeWriting(tool_input, plugin) !== '';

export function tryCases(cases: Case[], plugin?: string) {
  for (const { file, text, ci: result, asked } of cases) {
    test(`${file}${typeof text === 'string' ? `「${text.split('\n')[0]}」` : ''}は CI で ${result}、書いた直後は ${asked}`, () => {
      inProject(({ cwd, write }) => {
        write(file, text);
        assert.equal(ci(cwd, plugin), EXIT[result]);
        assert.equal(afterWriting(cwd, { file_path: join(cwd, file) }, plugin), asked);
        assert.equal(afterWriting(cwd, { command: 'シェルで書いた' }, plugin), asked);
      });
    });
  }
}
