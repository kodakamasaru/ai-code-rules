import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';

const EXCUSE = '// 時間が無いので仮\nconst a = 1;';
const CASES = [
  { file: 'a.ts', text: EXCUSE, ci: 'red', asked: true },
  { file: 'a.js', text: 'const a = 1; /* 仮 */', ci: 'red', asked: true },
  { file: 'a.mjs', text: '#!/usr/bin/env node\nconst a = 1;', ci: 'green', asked: false },
  { file: 'b.mjs', text: '#! 仮\nconst a = 1;', ci: 'red', asked: true },
  { file: 'a.tsx', text: 'export const A = () => <p>{/* 仮 */}</p>;', ci: 'red', asked: true },
  { file: 'a.css', text: '/* 仮 */\na { color: red }', ci: 'red', asked: true },
  { file: 'b.ts', text: '// https://example.com/why\nconst a = 1;', ci: 'green', asked: false },
  { file: 'c.ts', text: '/** https://example.com/why */\nconst a = 1;', ci: 'green', asked: false },
  { file: 'd.ts', text: '// https://example.com/why 回避策\nconst a = 1;', ci: 'red', asked: true },
  { file: 'e.ts', text: 'const a = "https://example.com // 文字";', ci: 'green', asked: false },
  { file: 'f.ts', text: '// @ts-expect-error\nconst a: string = 1;', ci: 'red', asked: true },
  { file: 'g.ts', text: '// ast-grep-ignore\n\n// 仮\nconst a = 1;', ci: 'red', asked: true },
  { file: 'h.ts', text: '// ast-grep-ignore: no-comments\n\n// 仮\nconst a = 1;', ci: 'red', asked: true },
  { file: 'i.ts', text: `\uFEFF${EXCUSE}`, ci: 'red', asked: true },
  { file: 'app/[id].ts', text: EXCUSE, ci: 'red', asked: true },
  { file: 'made/a.ts', text: EXCUSE, ci: 'green', asked: false },
  { file: 'big.ts', text: `// 仮\nconst a = '${'x'.repeat(4_300_000)}';`, ci: 'red', asked: true },
  { file: 'utf16.ts', text: Buffer.from(`\uFEFF${EXCUSE}`, 'utf16le'), ci: 'stopped', asked: 'stopped' },
  { file: 'no-bom.ts', text: Buffer.from('// tmp', 'utf16le'), ci: 'stopped', asked: 'stopped' },
  { file: 'sjis.ts', text: Buffer.from('2f2f2089bc', 'hex'), ci: 'stopped', asked: 'stopped' },
  { file: 'AGENTS.md', text: '必ず試験を流す', ci: 'green', asked: true },
  { file: 'app/CLAUDE.md', text: '必ず試験を流す', ci: 'green', asked: true },
  { file: '.claude/rules/a.md', text: '必ず試験を流す', ci: 'green', asked: true },
  { file: 'README.md', text: '必ず試験を流す', ci: 'green', asked: true },
  { file: 'docs/a.md', text: '必ず試験を流す', ci: 'green', asked: false },
];
const EXIT = { green: 0, red: 1, stopped: 2 };
const AN_HOUR_AGO = new Date(Date.now() - 3_600_000);

function inFolder(look) {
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

function inProject(look) {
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
const run = (script, options, plugin = PLUGIN) =>
  spawnSync(process.execPath, [join(plugin, 'check', script)], { encoding: 'utf8', ...options });
const ci = (cwd) => run('check.mjs', { cwd }).status;

function afterWriting(cwd, tool_input, plugin) {
  const input = JSON.stringify({ cwd, tool_input, duration_ms: 60_000 });
  const { status, stdout } = run('after-writing.mjs', { input }, plugin);
  return status === 2 ? 'stopped' : status === 0 && stdout !== '';
}

for (const { file, text, ci: result, asked } of CASES) {
  test(`${file}${typeof text === 'string' ? `「${text.split('\n')[0]}」` : ''}は CI で ${result}、書いた直後は ${asked}`, () => {
    inProject(({ cwd, write }) => {
      write(file, text);
      assert.equal(ci(cwd), EXIT[result]);
      assert.equal(afterWriting(cwd, { file_path: join(cwd, file) }), asked);
      assert.equal(afterWriting(cwd, { command: 'シェルで書いた' }), asked);
    });
  });
}

const COMMENTED = '// 番号を振る\nconst id = 1;\n/*\n * 続き\n */\nconst a = "// 文字";';
for (const [name, old_string, new_string, asked] of [
  ['1 行のコメントを消すだけなら、問い返す', '// 番号を振る\n', '', true],
  ['複数行のコメントの一部を消すだけなら、問い返す', ' * 続き\n', '', true],
  ['コメントを消して実装も直したら、黙る', '// 番号を振る\nconst id', 'const numbered', false],
  ['コメントを出典の URL に替えたら、黙る', '// 番号を振る', '// https://a.example', false],
  ['文字列の中の // を消したら、黙る', '// 文字', '', false],
]) {
  test(name, () => {
    inProject(({ cwd, write }) => {
      write('a.ts', COMMENTED.replaceAll('\n', '\r\n'));
      const file_path = join(cwd, 'a.ts');
      const asks = (tool_input) => {
        const { status, stdout } = run('before-writing.mjs', { input: JSON.stringify({ tool_input }) });
        assert.equal(status, 0);
        return stdout !== '';
      };
      assert.equal(asks({ file_path, old_string, new_string }), asked);
      assert.equal(asks({ file_path, content: COMMENTED.replace(old_string, new_string) }), asked);
    });
  });
}

for (const list of ['.gitignore', '.ignore']) {
  test(`${list} に載っていても、git に入っていれば赤`, () => {
    inProject(({ cwd, write, commit }) => {
      write(list, 'a.ts');
      write('a.ts', EXCUSE);
      commit();
      assert.equal(ci(cwd), EXIT.red);
    });
  });
}

test('見る物が無い・git の外・読めないファイルは、緑でも赤でもなく「動かなかった」', () => {
  inFolder(({ cwd, write, git }) => {
    assert.equal(ci(cwd), EXIT.stopped);
    git('init', '--quiet');
    write('docs/a.md', '読み物だけ');
    assert.equal(ci(cwd), EXIT.stopped);
    write('gone.ts', EXCUSE);
    git('add', '.');
    rmSync(join(cwd, 'gone.ts'));
    assert.equal(ci(cwd), EXIT.stopped);
  });
});

for (const [name, finish] of [
  ['git add まで済ませても', ({ git }) => git('add', '.')],
  ['コミットまで済ませても', ({ commit }) => commit()],
  ['子のフォルダから親の物を直しても', () => {}],
]) {
  test(`シェルで書いて、${name}見直させる`, () => {
    inProject((project) => {
      project.write('AGENTS.md', '必ず試験を流す');
      project.write('child/a.txt', '');
      finish(project);
      assert.equal(afterWriting(join(project.cwd, 'child'), { command: 'シェルで書いた' }), true);
    });
  });
}

test('最初のコミットより前でも見直させる', () => {
  inProject(({ cwd, write, git }) => {
    rmSync(join(cwd, '.git'), { recursive: true });
    git('init', '--quiet');
    write('AGENTS.md', '必ず試験を流す');
    git('add', '.');
    assert.equal(afterWriting(cwd, { command: 'シェルで書いた' }), true);
  });
});

test('前からあったファイルと、取り込んだだけのファイルは、もう一度見直させない', () => {
  inProject(({ cwd, write, commit }) => {
    write('AGENTS.md', '必ず試験を流す');
    commit(AN_HOUR_AGO);
    assert.equal(afterWriting(cwd, { command: 'git pull' }), false);
    write('README.md', '必ず試験を流す');
    utimesSync(join(cwd, 'README.md'), AN_HOUR_AGO, AN_HOUR_AGO);
    assert.equal(afterWriting(cwd, { command: '別の事をした' }), false);
  });
});

test('CI で決まりを使っていないプロジェクトと、git の外では黙る', () => {
  inFolder(({ cwd, write, git }) => {
    write('a.ts', EXCUSE);
    for (const prepare of [() => {}, () => git('init', '--quiet')]) {
      prepare();
      assert.equal(afterWriting(cwd, { file_path: join(cwd, 'a.ts') }), false);
      assert.equal(afterWriting(cwd, { command: 'シェルで書いた' }), false);
    }
  });
});

test('git が動かない時は、黙らずに「動かなかった」と伝える', () => {
  inProject(({ cwd, write }) => {
    write('a.ts', EXCUSE);
    rmSync(join(cwd, '.git/HEAD'));
    assert.equal(afterWriting(cwd, { file_path: join(cwd, 'a.ts') }), 'stopped');
    assert.equal(afterWriting(cwd, { command: 'シェルで書いた' }), 'stopped');
  });
});

function withCopy(look) {
  inFolder(({ cwd: copy }) => {
    for (const part of ['check', 'package.json', 'package-lock.json', 'node_modules/@ast-grep'])
      cpSync(join(PLUGIN, part), join(copy, part), { recursive: true });
    look(copy);
  });
}

const napi = (copy, file = '') => join(copy, 'node_modules/@ast-grep/napi', file);
for (const [name, cut] of [
  ['空のフォルダだけの', (copy) => rmSync(dirname(napi(copy)), { recursive: true })],
  ['途中までしか入っていない', (copy) => rmSync(napi(copy, 'index.js'))],
  ['書きかけの', (copy) => writeFileSync(napi(copy, 'index.js'), 'const a = {')],
]) {
  test(`部品が${name}写しは、使う時に自分で直る`, () => {
    inProject(({ cwd, write }) => {
      withCopy((copy) => {
        cut(copy);
        write('a.ts', EXCUSE);
        assert.equal(afterWriting(cwd, { command: 'シェルで書いた' }, copy), true);
        assert.equal(afterWriting(cwd, { file_path: join(cwd, 'a.ts') }, copy), true);
      });
    });
  });
}

test('決めた版でない Node では、黙らずに「動かなかった」と伝える', () => {
  inProject(({ cwd, write }) => {
    withCopy((copy) => {
      writeFileSync(join(copy, 'package.json'), JSON.stringify({ type: 'module', engines: { node: '1' } }));
      write('a.ts', EXCUSE);
      assert.equal(afterWriting(cwd, { file_path: join(cwd, 'a.ts') }, copy), 'stopped');
    });
  });
});

test('検査を入れていないプロジェクトでは、部品が無くても入れに行かない', () => {
  inFolder(({ cwd, write, git }) => {
    git('init', '--quiet');
    write('a.ts', EXCUSE);
    withCopy((copy) => {
      rmSync(join(copy, 'node_modules'), { recursive: true });
      assert.equal(afterWriting(cwd, { file_path: join(cwd, 'a.ts') }, copy), false);
      assert.equal(existsSync(join(copy, 'node_modules')), false);
    });
  });
});
