import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { inFolder, type Project, runHook } from '../../check/trial.ts';

const HOOK = 'rules/no-direct-push/hook.ts';
const STOPPED = /main への直接 push を止めた/;

function inBranch(branch: string, look: (project: Project) => void) {
  inFolder((project) => {
    project.git('init', '--quiet', '--initial-branch', branch);
    project.git('init', '--quiet', '--bare', 'far.git');
    project.write('a.txt', 'a');
    project.write('.gitignore', 'far.git\ntree');
    project.commit();
    project.git('remote', 'add', 'far', join(project.cwd, 'far.git'));
    project.git('config', 'remote.pushDefault', 'far');
    project.git('config', 'push.default', 'current');
    project.git('worktree', 'add', '--quiet', '-b', 'feat/tree', 'tree');
    look(project);
  });
}

function bashInSession({ cwd, write }: Project, command: string, env: Record<string, string> = {}) {
  write('session.env', '');
  const file = join(cwd, 'session.env');
  assert.equal(runHook(HOOK, {}, { ...env, CLAUDE_ENV_FILE: file }).status, 0);
  return spawnSync('bash', ['-c', `${readFileSync(file, 'utf8')}\n${command}`], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });
}

const PUSHES: [branch: string, command: string, stopped: boolean][] = [
  ['main', 'git push ./far.git main', true],
  ['main', 'git push ./far.git HEAD', true],
  ['main', 'git push', true],
  ['main', 'cd tree && git push far HEAD:main', true],
  ['work', 'git push ./far.git work:main', true],
  ['work', 'b=main; git push ./far.git work:$b', true],
  ['main', 'cd tree && git push', false],
  ['main', 'cd tree && git push far HEAD', false],
  ['main', 'git -C tree push -u far HEAD', false],
  ['main', 'git push far main:work', false],
  ['work', 'git push', false],
  ['work', 'git push ./far.git work', false],
  ['work', 'git push ./far.git work:main-2', false],
  ['work', 'git push ./far.git work:feat/main', false],
];
for (const [branch, command, stopped] of PUSHES) {
  test(`${branch} で「${command}」は${stopped ? '止まる' : '通る'}`, () => {
    inBranch(branch, (project) => {
      const { status, stderr } = bashInSession(project, command);
      assert.equal(status !== 0, stopped, stderr);
      assert.equal(STOPPED.test(stderr), stopped, stderr);
      const arrived = spawnSync('git', ['-C', 'far.git', 'for-each-ref'], { cwd: project.cwd, encoding: 'utf8' });
      assert.equal(arrived.stdout === '', stopped);
    });
  });
}

test('プロジェクトが元から持つ pre-push と、前からある git の設定は、そのまま効く', () => {
  inBranch('work', (project) => {
    project.write('.git/hooks/pre-push', '#!/bin/sh\necho 元からの検査 >&2\nexit 1\n');
    spawnSync('chmod', ['+x', '.git/hooks/pre-push'], { cwd: project.cwd });
    const before = { GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'a.b', GIT_CONFIG_VALUE_0: '前からの値' };
    assert.match(bashInSession(project, 'git push ./far.git work').stderr, /元からの検査/);
    assert.match(bashInSession(project, 'git config a.b', before).stdout, /前からの値/);
    assert.match(bashInSession(project, 'git push ./far.git work:main', before).stderr, STOPPED);
  });
});

test('PowerShell にも渡る形：1 行に代入 1 つで、値に / と \\ が無い', () => {
  inBranch('work', (project) => {
    const lines = bashInSession(project, 'cat session.env').stdout.trim().split('\n');
    for (const line of lines) assert.match(line, /^export \w+=([\w.-]+|'[^'/\\]+')$/);
  });
});

test('git に渡す場所が無ければ、黙らずに失敗する', () => {
  const { status, stderr } = runHook(HOOK, {}, { CLAUDE_ENV_FILE: '' });
  assert.notEqual(status, 0);
  assert.match(stderr, /渡せない/);
});

test('git が見張りを動かせない時は、どうするかを 1 行で伝え、動かせる時は黙る', () => {
  inFolder(({ cwd, write }) => {
    write('empty/a.txt', '');
    const said = (env: Record<string, string>) =>
      runHook(HOOK, {}, { ...env, CLAUDE_ENV_FILE: join(cwd, 'session.env') }).stdout;
    const path = Object.keys(process.env).find((name) => name.toUpperCase() === 'PATH') ?? 'PATH';
    assert.equal(said({}), '');
    assert.match(said({ [path]: join(cwd, 'empty') }), /^この git は古く.*枝を作って PR を出す。\n$/);
  });
});
