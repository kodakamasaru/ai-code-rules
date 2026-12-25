import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import * as trial from './trial.mjs';

const { AN_HOUR_AGO, EXIT, inFolder, inProject, PLUGIN } = trial;
const SAMPLE = `export const written = [
  { severity: 'error', find: { kind: 'comment' }, message: '赤にする見本' },
  { severity: 'warning', files: /(AGENTS|README)\\.md$/, message: '見直させる見本' },
];`;

function copyWithSampleRule(copy) {
  for (const part of ['check', 'package.json', 'package-lock.json', 'node_modules/@ast-grep'])
    cpSync(join(PLUGIN, part), join(copy, part), { recursive: true });
  mkdirSync(join(copy, 'rules/sample'), { recursive: true });
  writeFileSync(join(copy, 'rules/sample/rule.mjs'), SAMPLE);
}

const SAMPLED = mkdtempSync(join(tmpdir(), 'ai-code-rules-'));
copyWithSampleRule(SAMPLED);
after(() => rmSync(SAMPLED, { recursive: true }));
const ci = (cwd) => trial.ci(cwd, SAMPLED);
const afterWriting = (cwd, tool_input, plugin = SAMPLED) => trial.afterWriting(cwd, tool_input, plugin);

const EXCUSE = '// 時間が無いので仮\nconst a = 1;';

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
    copyWithSampleRule(copy);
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
