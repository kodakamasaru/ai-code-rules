import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';

export const EXIT = { green: 0, red: 1, stopped: 2 };
export const AN_HOUR_AGO = new Date(Date.now() - 3_600_000);

export function inFolder(look) {
  const cwd = mkdtempSync(join(tmpdir(), 'ai-code-rules-'));
  const write = (file, text) => {
    mkdirSync(dirname(join(cwd, file)), { recursive: true });
    writeFileSync(join(cwd, file), text);
  };
  const git = (...args) => execFileSync('git', args, { cwd, stdio: 'ignore' });
  const commit = (date = new Date()) => {
    git('add', '--all', '--force');
    const env = { ...process.env, GIT_AUTHOR_DATE: date.toISOString(), GIT_COMMITTER_DATE: date.toISOString() };
    const who = ['-c', 'user.name=a', '-c', 'user.email=a@example.com'];
    execFileSync('git', [...who, 'commit', '--quiet', '--message', 'a'], { cwd, env });
  };
  try {
    return look({ cwd, write, git, commit });
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

export function inProject(look) {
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

const PLUGIN = dirname(import.meta.dirname);
const SAMPLE = `export const written = [
  { severity: 'error', find: { kind: 'comment' }, message: '赤にする見本' },
  { severity: 'warning', files: /(AGENTS|README)\\.md$/, message: '見直させる見本' },
];`;
export const run = (script, options, plugin = PLUGIN) =>
  spawnSync(process.execPath, [join(plugin, 'check', script)], { encoding: 'utf8', ...options });
export const ci = (cwd, plugin) => run('check.mjs', { cwd }, plugin).status;

export function copyWithSampleRule(copy) {
  for (const part of ['check', 'package.json', 'package-lock.json', 'node_modules/@ast-grep'])
    cpSync(join(PLUGIN, part), join(copy, part), { recursive: true });
  mkdirSync(join(copy, 'rules/sample'), { recursive: true });
  writeFileSync(join(copy, 'rules/sample/rule.mjs'), SAMPLE);
}

export function afterWriting(cwd, tool_input, plugin) {
  const input = JSON.stringify({ cwd, tool_input, duration_ms: 60_000 });
  const { status, stdout } = run('after-writing.mjs', { input }, plugin);
  return status === 2 ? 'stopped' : status === 0 && stdout !== '';
}

export function tryCases(cases) {
  for (const { file, text, ci: result, asked } of cases) {
    test(`${file}${typeof text === 'string' ? `「${text.split('\n')[0]}」` : ''}は CI で ${result}、書いた直後は ${asked}`, () => {
      inProject(({ cwd, write }) => {
        write(file, text);
        assert.equal(ci(cwd), EXIT[result]);
        assert.equal(afterWriting(cwd, { file_path: join(cwd, file) }), asked);
        assert.equal(afterWriting(cwd, { command: 'シェルで書いた' }), asked);
      });
    });
  }
}
