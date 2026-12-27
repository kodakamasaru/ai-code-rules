import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import { test } from 'node:test';
import config from '../../hooks/hooks.json' with { type: 'json' };
import { inFolder, PLUGIN, type Project, runHook } from '../../check/trial.ts';

const WEEKLY = {
  chalk: 600_000_000,
  chalkk: 4,
  'ast-grep': 8_220,
  '@ast-grep/cli': 3_700_000,
  'rare-one': 120,
  'rare-two': 95,
  '@rare/create-config': 9,
  '@rare/create': 9,
};

function fakeNpm(weekly: Record<string, number>, state: string) {
  const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
  globalThis.fetch = async (input, init) => {
    const { host, pathname, searchParams } = new URL(String(input));
    if (state === 'offline' || (state === 'no-counts' && host === 'api.npmjs.org'))
      throw new TypeError('fetch failed', { cause: { code: 'ENOTFOUND' } });
    if (state === 'slow')
      return new Promise((_, reject) => {
        const waiting = setInterval(() => {}, 1000);
        init?.signal?.addEventListener('abort', () => {
          clearInterval(waiting);
          reject(init.signal?.reason);
        });
      });
    if (state === 'broken') return answer({}, 503);
    if (host === 'api.npmjs.org') {
      const names = pathname.replace('/downloads/point/last-week/', '').split(',');
      const counts = names.map((name) => [name, name in weekly ? { downloads: weekly[name] } : null]);
      if (names.length > 1) return answer(Object.fromEntries(counts));
      return counts[0][1] ? answer(counts[0][1]) : answer({}, 404);
    }
    if (pathname === '/-/v1/search') {
      const near = Object.entries(weekly).filter(
        ([name]) => name !== 'chalkk' && name.includes(searchParams.get('text') ?? ''),
      );
      return answer({ objects: near.map(([name, used]) => ({ package: { name }, downloads: { weekly: used } })) });
    }
    const name = decodeURIComponent(pathname.slice(1).replace(/\/latest$/, ''));
    return name in weekly ? answer({ repository: { url: `git+https://github.com/x/${name}.git` } }) : answer({}, 404);
  };
}

const withNpm = (state: string) => ({
  NODE_OPTIONS: `--import=data:text/javascript,${encodeURIComponent(`(${fakeNpm})(${JSON.stringify(WEEKLY)}, '${state}')`)}`,
});

function inNpmProject(look: (project: Project) => void) {
  inFolder((project) => {
    project.git('init', '--quiet');
    project.write('.gitignore', 'node_modules');
    project.write('package.json', JSON.stringify({ dependencies: { 'rare-one': '1' } }));
    project.write('app/package.json', '{}');
    project.write('inside/package.json', JSON.stringify({ name: '@ours/inside' }));
    project.write('node_modules/.bin/here', '');
    project.write('app/node_modules/.bin/in-app', '');
    project.commit();
    look(project);
  });
}

function answerTo(cwd: string, command: string, state = 'up') {
  const { status, stdout, stderr } = runHook(
    'rules/unknown-packages/hook.ts',
    { cwd, tool_input: { command } },
    withNpm(state),
  );
  assert.equal(status, 0, stderr);
  if (!stdout) return { decision: 'pass', reason: '' };
  const { permissionDecision: decision, permissionDecisionReason: reason } = JSON.parse(stdout).hookSpecificOutput;
  return { decision, reason };
}

const CASES: [command: string, decision: 'pass' | 'ask' | 'deny'][] = [
  ['npm install chalkk', 'deny'],
  ['npm i -D chalkk@1.0.0', 'deny'],
  ['pnpm --filter app add chalkk', 'deny'],
  ['npx --yes chalkk', 'deny'],
  ['npx chalkk', 'deny'],
  ['npx -p chalkk chalk', 'deny'],
  ['pnpm dlx ast-grep --version', 'deny'],
  ['npm exec --yes -- ast-grep', 'deny'],
  ['CI=1 npm create chalkk', 'deny'],
  ['npm install a@npm:chalkk@1', 'deny'],
  ['npm install not-in-npm', 'deny'],
  ['cd "C:/a/b" && npm install chalkk && echo "---"', 'deny'],
  ['cd "C:/a/b" && npx --yes chalkk --version | grep "x"', 'deny'],
  ['echo "a\\"" && npm install chalkk && echo "b"', 'deny'],
  ["# don't\nnpm install chalkk\necho 'b'", 'deny'],
  ['corepack pnpm add chalkk', 'deny'],
  ['corepack pnpm@12.30.1 add -D chalkk', 'deny'],
  ['cd app && corepack npm i chalkk', 'deny'],
  ['corepack npx chalkk', 'deny'],
  ['npx --yes rare-one', 'ask'],
  ['npm create @rare/config@latest', 'ask'],
  ['npm init @rare', 'ask'],
  ['npm install chalk', 'pass'],
  ['npm install @ast-grep/cli > log.txt 2>&1', 'pass'],
  ['npx --yes chalk', 'pass'],
  ['npx here', 'pass'],
  ['cd app && npx in-app', 'pass'],
  ['npm install', 'pass'],
  ['npm ci', 'pass'],
  ['npm install ./far', 'pass'],
  ['corepack enable', 'pass'],
  ['corepack prepare pnpm@12.30.1 --activate', 'pass'],
  ['corepack pnpm install', 'pass'],
  ['corepack pnpm add chalk', 'pass'],
  ['npm run x chalkk', 'pass'],
  ['pnpm exec chalkk', 'pass'],
  ['npm install @ours/inside', 'pass'],
  ['git commit -m "npm install chalkk"', 'pass'],
  ['git add "a.ts" && git commit -m "x; npm install chalkk"', 'pass'],
];
for (const [command, decision] of CASES) {
  test(`「${command}」は ${decision}`, () => {
    inNpmProject(({ cwd }) => assert.equal(answerTo(cwd, command).decision, decision));
  });
}

test('止める時は、公式の出どころ・使われている数・そっくりな名前を出す', () => {
  inNpmProject(({ cwd }) => {
    const { reason } = answerTo(cwd, 'npm install chalkk ast-grep rare-one not-in-npm');
    assert.match(
      reason,
      /chalkk\n- 公式の出どころ：git\+https:\/\/github\.com\/x\/chalkk\.git\n- 使われている数：週 4 回\n- .*：chalk（週 600,000,000 回）/,
    );
    assert.match(reason, /ast-grep\n.*\n- 使われている数：週 8,220 回\n- .*：@ast-grep\/cli（週 3,700,000 回）/);
    assert.match(reason, /rare-one\n.*\n.*週 120 回\n- .*：無い/);
    assert.match(reason, /not-in-npm\n- 公式の出どころ：npm に無い名前/);
  });
});

for (const state of ['offline', 'slow', 'broken']) {
  test(`npm が ${state} なら、よく使われる名前も「確かめられなかった」と止める`, () => {
    inNpmProject(({ cwd }) => {
      const { decision, reason } = answerTo(cwd, 'npm install chalk', state);
      assert.equal(decision, 'deny');
      assert.match(reason, /chalk\n- 確かめられなかった：registry\.npmjs\.org/);
    });
  });
}

test('数の問い合わせ先だけにつながらない時は、よく使われる名前は通り、ほかは確かめられなかった所を出して聞く', () => {
  inNpmProject(({ cwd }) => {
    assert.equal(answerTo(cwd, 'npm install chalk', 'no-counts').decision, 'pass');
    const { decision, reason } = answerTo(cwd, 'npm install chalkk', 'no-counts');
    assert.equal(decision, 'ask');
    assert.match(reason, /確かめられなかった（api\.npmjs\.org につながらない：ENOTFOUND）/);
  });
});

test('package.json に書いてから名前なしで入れても止まる', () => {
  inNpmProject(({ cwd, write }) => {
    write('app/package.json', JSON.stringify({ devDependencies: { chalkk: '^1', local: 'file:../a', chalk: '5' } }));
    assert.match(answerTo(cwd, 'pnpm install').reason, /chalkk/);
    assert.doesNotMatch(answerTo(cwd, 'pnpm install').reason, /local/);
    assert.equal(answerTo(cwd, 'ls').decision, 'pass');
  });
});

test('壊れた package.json があっても、名前なしの npm install は動き、ほかの名前は見る', () => {
  inNpmProject(({ cwd, write }) => {
    write('broken/package.json', '{');
    assert.equal(answerTo(cwd, 'npm install').decision, 'pass');
    write('app/package.json', `\uFEFF${JSON.stringify({ dependencies: { chalkk: '1' } })}`);
    assert.match(answerTo(cwd, 'npm install').reason, /chalkk/);
  });
});

const action = readFileSync(join(import.meta.dirname, 'action.yml'), 'utf8');
const command = action.match(/run: (.+)/)?.[1];

function onPullRequest(added: Record<string, string>, state: string) {
  let result = { status: null as number | null, stdout: '' };
  inNpmProject(({ cwd, write, commit }) => {
    write('app/package.json', JSON.stringify({ dependencies: added }));
    commit();
    assert.ok(command);
    const PATH = `${dirname(process.execPath)}${delimiter}${process.env.PATH}`;
    const env = { ...process.env, PATH, GITHUB_ACTION_PATH: import.meta.dirname, ...withNpm(state) };
    result = spawnSync('bash', ['-c', command], { cwd, env, encoding: 'utf8' });
  });
  return result;
}

const PULLS: [name: string, state: string, status: number, facts?: RegExp][] = [
  ['chalk', 'up', 0],
  ['rare-one', 'up', 0],
  ['@ours/inside', 'up', 0],
  ['rare-two', 'up', 1, /出どころ：.*rare-two\.git\n.*週 95 回\n.*：無い/],
  ['chalkk', 'up', 1, /出どころ：.*chalkk\.git\n.*週 4 回\n.*：chalk（週 600,000,000 回）/],
  ['ast-grep', 'up', 1, /週 8,220 回\n.*：@ast-grep\/cli/],
  ['not-in-npm', 'up', 1, /npm に無い名前/],
  ['chalk', 'offline', 2, /確かめられなかった：registry\.npmjs\.org/],
];
for (const [name, state, status, facts] of PULLS) {
  test(`PR の ${name} は ${status} で終わり、見て決める事が 1 つの赤に全部出る（npm は ${state}）`, () => {
    const result = onPullRequest({ [name]: '1' }, state);
    assert.equal(result.status, status, result.stdout);
    if (!facts) return;
    const [error, ...others] = result.stdout.trimEnd().split('\n');
    assert.match(error, /^::error::/);
    assert.deepEqual(others, []);
    assert.match(decodeURIComponent(error), facts);
  });
}

test('会話の始めに渡す設定を、npm と pnpm が読む', () => {
  inFolder(({ cwd, write }) => {
    write('session.env', '');
    const shell = config.hooks.SessionStart[0].hooks.find(({ command }) =>
      command.includes('rules/unknown-packages/session.env'),
    );
    assert.ok(shell);
    const env = { ...process.env, CLAUDE_PLUGIN_ROOT: PLUGIN, CLAUDE_ENV_FILE: join(cwd, 'session.env') };
    execFileSync('bash', ['-c', shell.command], { env });
    const settings = readFileSync(join(cwd, 'session.env'), 'utf8');
    for (const line of settings.trim().split('\n')) assert.match(line, /^export \w+=\w+$/);
    const ask = 'npm config get yes; npm config get min-release-age';
    const answers = execFileSync('bash', ['-c', `${settings}${ask}`], { cwd, encoding: 'utf8' });
    assert.deepEqual(answers.trim().split('\n'), ['false', '3']);
  });
});
