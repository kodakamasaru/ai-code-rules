import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import config from '../hooks/hooks.json' with { type: 'json' };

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
export function runHook(file: string, input: object, env: Record<string, string> = {}, plugin = PLUGIN) {
  const handlers = Object.values(config.hooks).flatMap((groups) => groups.flatMap(({ hooks }) => hooks as Handler[]));
  const handler = handlers.find(({ args }) => args?.at(-1) === `\${CLAUDE_PLUGIN_ROOT}/${file}`);
  assert.equal(handler?.command, 'node', `hooks.json が ${file} を node で呼んでいない`);
  const placed = (handler?.args ?? []).map((arg) => arg.replace('${CLAUDE_PLUGIN_ROOT}', plugin));
  return spawnSync(process.execPath, placed, {
    input: JSON.stringify(input),
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });
}

export function afterWriting(cwd: string, tool_input: Record<string, string>, plugin?: string): Asked {
  const { status, stdout } = runHook('check/after-writing.ts', { cwd, tool_input, duration_ms: 60_000 }, {}, plugin);
  return status === 2 ? 'stopped' : status === 0 && stdout !== '';
}

export function asksBeforeWriting(tool_input: Record<string, string>, plugin?: string) {
  const { status, stdout } = runHook('check/before-writing.ts', { tool_input }, {}, plugin);
  assert.equal(status, 0);
  return stdout !== '';
}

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
