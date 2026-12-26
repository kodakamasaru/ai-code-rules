import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { inFolder, type Project, runHook } from '../../check/trial.ts';

const STOPPED = /main への直接 push を止めた/;

function inBranch(branch: string, look: (project: Project) => void) {
  inFolder((project) => {
    project.git('init', '--quiet', '--initial-branch', branch);
    project.git('init', '--quiet', '--bare', 'far.git');
    project.write('a.txt', 'a');
    project.write('.gitignore', 'far.git');
    project.commit();
    look(project);
  });
}

function bashInSession({ cwd, write }: Project, command: string, env: Record<string, string> = {}) {
  write('session.env', '');
  const file = join(cwd, 'session.env');
  assert.equal(runHook('rules/no-direct-push/session.ts', {}, { ...env, CLAUDE_ENV_FILE: file }).status, 0);
  return spawnSync('bash', ['-c', `${readFileSync(file, 'utf8')}\n${command}`], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, ...env },
  });
}

const ASKED_OF_GIT: [branch: string, command: string, stopped: boolean][] = [
  ['main', 'git push ./far.git main', true],
  ['main', 'git push ./far.git HEAD', true],
  ['work', 'git push ./far.git work:main', true],
  ['work', 'b=main; git push ./far.git work:$b', true],
  ['work', 'git push ./far.git work', false],
  ['work', 'git push ./far.git work:main-2', false],
  ['work', 'git push ./far.git work:feat/main', false],
];
for (const [branch, command, stopped] of ASKED_OF_GIT) {
  test(`${branch} で「${command}」は、git が${stopped ? '止める' : '通す'}`, () => {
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
  const { status, stderr } = runHook('rules/no-direct-push/session.ts', {}, { CLAUDE_ENV_FILE: '' });
  assert.notEqual(status, 0);
  assert.match(stderr, /渡せない/);
});

const READ_FROM_TEXT: [branch: string, command: string, stopped: boolean][] = [
  ['work', 'git push origin main', true],
  ['work', 'git push origin HEAD:main', true],
  ['work', 'git push origin +work:refs/heads/main', true],
  ['work', 'git push origin --delete main', true],
  ['work', 'git commit -m "a" && git -C . push -u origin main', true],
  ['main', 'git push', true],
  ['main', 'git push origin HEAD', true],
  ['work', 'git push', false],
  ['work', 'git push -u origin HEAD', false],
  ['main', 'git push origin main:work', false],
  ['work', 'git push origin main-2', false],
  ['work', 'git commit -m "git push origin main"', false],
  ['work', "cat > a.md <<'END'\ngit push origin main\nEND", false],
  ['work', 'git stash push -m main', false],
];
for (const [branch, command, stopped] of READ_FROM_TEXT) {
  test(`${branch} で「${command}」は、コマンドの文で${stopped ? '止まる' : '通る'}`, () => {
    inBranch(branch, ({ cwd }) => {
      const { status, stdout } = runHook('rules/no-direct-push/hook.ts', { cwd, tool_input: { command } });
      assert.equal(status, 0);
      assert.equal(stdout.includes('"deny"') && STOPPED.test(stdout), stopped);
    });
  });
}
