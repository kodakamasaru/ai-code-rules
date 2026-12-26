import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import * as trial from './trial.ts';

type Project = trial.Project;
const { AN_HOUR_AGO, EXIT, inFolder, inProject, PLUGIN } = trial;
const SAMPLE = `export const written = [
  { severity: 'error', find: { kind: 'comment' }, message: '赤にする見本' },
  { severity: 'warning', files: /(AGENTS|README)\\.md$/, message: '見直させる見本' },
  { severity: 'error', folder: (names) => names.includes('one') && names.includes('two'), message: 'フォルダの見本' },
];
export const edited = [{ find: (before, after) => before.text() !== after.text(), message: '問い返す見本' }];`;

function copyWithSampleRule(copy: string) {
  for (const part of ['check', 'package.json', 'package-lock.json', 'node_modules/@ast-grep'])
    cpSync(join(PLUGIN, part), join(copy, part), { recursive: true });
  mkdirSync(join(copy, 'rules/sample'), { recursive: true });
  writeFileSync(join(copy, 'rules/sample/rule.ts'), SAMPLE);
}

const SAMPLED = mkdtempSync(join(tmpdir(), 'ai-code-rules-'));
copyWithSampleRule(SAMPLED);
after(() => rmSync(SAMPLED, { recursive: true }));
const ci = (cwd: string) => trial.ci(cwd, SAMPLED);
const afterWriting = (cwd: string, tool_input: Record<string, string>, plugin = SAMPLED) =>
  trial.afterWriting(cwd, tool_input, plugin);

const EXCUSE = '// 時間が無いので仮\nconst a = 1;';

trial.tryCases(
  [
    { file: 'a.js', text: EXCUSE, ci: 'red', asked: true },
    { file: 'a.tsx', text: 'export const A = () => <p>{/* 仮 */}</p>;', ci: 'red', asked: true },
    { file: 'a.css', text: '/* 仮 */', ci: 'red', asked: true },
    { file: 'i.ts', text: `\uFEFF${EXCUSE}`, ci: 'red', asked: true },
    { file: 'app/[id].ts', text: EXCUSE, ci: 'red', asked: true },
    { file: 'made/a.ts', text: EXCUSE, ci: 'green', asked: false },
    { file: 'big.ts', text: `// 仮\nconst a = '${'x'.repeat(4_300_000)}';`, ci: 'red', asked: true },
    { file: 'utf16.ts', text: Buffer.from(`\uFEFF${EXCUSE}`, 'utf16le'), ci: 'stopped', asked: 'stopped' },
    { file: 'no-bom.ts', text: Buffer.from('// tmp', 'utf16le'), ci: 'stopped', asked: 'stopped' },
    { file: 'sjis.ts', text: Buffer.from('2f2f2089bc', 'hex'), ci: 'stopped', asked: 'stopped' },
  ],
  SAMPLED,
);

test('編集の前と後を決まりに渡し、問い返す', () => {
  inProject(({ cwd, write }) => {
    write('a.ts', 'const a = 1;');
    write('a.md', 'const a = 1;');
    const asks = (file: string, new_string: string) =>
      trial.asksBeforeWriting({ file_path: join(cwd, file), old_string: '1', new_string }, SAMPLED);
    assert.equal(asks('a.ts', '2'), true);
    assert.equal(asks('a.ts', '1'), false);
    assert.equal(asks('a.md', '2'), false);
  });
});

test('名前に [ ] のあるファイルを書いた時、似た名前の別のファイルは見ない', () => {
  inProject(({ cwd, write }) => {
    write('app/i.ts', EXCUSE);
    write('app/[id].ts', 'const a = 1;');
    assert.equal(afterWriting(cwd, { file_path: join(cwd, 'app/[id].ts') }), false);
  });
});

test('フォルダの決まりには、今そこに並んでいる物を、道具が作った印の付いた物も渡す', () => {
  inProject(({ cwd, write, commit }) => {
    const crowded = () => [ci(cwd) === EXIT.red, afterWriting(cwd, { file_path: join(cwd, 'a/b/one') })];
    write('a/b/one', '');
    write('a/two', '');
    assert.deepEqual(crowded(), [false, false]);
    write('a/b/two', '');
    assert.deepEqual(crowded(), [true, true]);
    commit();
    rmSync(join(cwd, 'a/b/two'));
    assert.deepEqual(crowded(), [false, false]);
    write('a/b/two', '');
    write('a/b/.gitattributes', '* linguist-generated');
    assert.deepEqual(crowded(), [true, true]);
  });
});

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

const FINISHES: [string, (project: Project) => void][] = [
  ['git add まで済ませても', ({ git }) => git('add', '.')],
  ['コミットまで済ませても', ({ commit }) => commit()],
  ['子のフォルダから親の物を直しても', () => {}],
];
for (const [name, finish] of FINISHES) {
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

function withCopy(look: (copy: string) => void) {
  inFolder(({ cwd: copy }) => {
    copyWithSampleRule(copy);
    look(copy);
  });
}

const callAfterWriting = (cwd: string, file_path: string) =>
  JSON.stringify({ hook_event_name: 'PostToolUse', session_id: 'a', cwd, tool_input: { file_path } });

test('部品がまだ無い時に 4 人が同時に書いても、全員の分を検査し、部品は壊れずに 1 つ残る', () => {
  inProject(({ cwd, write }) => {
    withCopy((copy) => {
      rmSync(join(copy, 'node_modules'), { recursive: true });
      write('a.ts', EXCUSE);
      write('.git/call.json', callAfterWriting(cwd, join(cwd, 'a.ts')));
      const node = [process.execPath, ...trial.placed('check/hook.ts', copy)].map((word) => `"${word}"`).join(' ');
      const four = `for one in 1 2 3 4; do ${node} < .git/call.json > .git/said-$one & done; wait`;
      const env = { ...process.env, CLAUDE_PLUGIN_DATA: join(cwd, '.git') };
      spawnSync('bash', ['-c', four], { cwd, env });
      for (const one of [1, 2, 3, 4]) assert.match(readFileSync(join(cwd, `.git/said-${one}`), 'utf8'), /赤にする見本/);
      assert.deepEqual(
        readdirSync(copy).filter((name) => name.startsWith('.')),
        [],
      );
      assert.equal(afterWriting(cwd, { file_path: join(cwd, 'a.ts') }, copy), true);
    });
  });
});

test('部品が入らないと伝えた後でも、入るようになったら、同じ会話で検査する', () => {
  inProject(({ cwd, write }) => {
    withCopy((copy) => {
      const lock = readFileSync(join(copy, 'package-lock.json'));
      rmSync(join(copy, 'node_modules'), { recursive: true });
      rmSync(join(copy, 'package-lock.json'));
      write('a.ts', EXCUSE);
      const written = { file_path: join(cwd, 'a.ts') };
      assert.match(trial.saidAfterWriting(cwd, written, copy), /部品が入らない/);
      writeFileSync(join(copy, 'package-lock.json'), lock);
      assert.match(trial.saidAfterWriting(cwd, written, copy), /赤にする見本/);
    });
  });
});

const SPOILED: [string, RegExp, (copy: string) => void][] = [
  [
    '決めた版でない Node',
    /Node 1 が要る/,
    (copy) => writeFileSync(join(copy, 'package.json'), JSON.stringify({ type: 'module', engines: { node: '1' } })),
  ],
  [
    '部品を入れられない所',
    /部品が入らない/,
    (copy) => {
      rmSync(join(copy, 'node_modules'), { recursive: true });
      rmSync(join(copy, 'package-lock.json'));
    },
  ],
];
for (const [place, fix, spoil] of SPOILED) {
  test(`${place}では、直し方を 1 回だけ、1 行で伝える`, () => {
    inProject(({ cwd, write }) => {
      withCopy((copy) => {
        spoil(copy);
        write('a.ts', EXCUSE);
        const file_path = join(cwd, 'a.ts');
        const said = trial.saidBeforeWriting({ file_path, old_string: '1', new_string: '2' }, copy);
        assert.match(said, fix);
        assert.doesNotMatch(said, /\n|Error/);
        assert.equal(trial.saidAfterWriting(cwd, { file_path }, copy), '');
        assert.equal(trial.saidAfterWriting(cwd, { command: 'シェルで書いた' }, copy), '');
      });
    });
  });
}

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
