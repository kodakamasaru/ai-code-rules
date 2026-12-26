import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { ci, EXIT, inProject, runHook } from '../../check/trial.ts';
import { written } from './rule.ts';

const SHAPE = '見出しは、名前';
const LENGTH = '行を超えた';
const LINKS = '場所へのリンクだけ';

const readme = (...parts: string[]) => `# a\n\n${parts.join('\n\n')}\n`;
const ABOUT = '## これは何か\n\nAI が書くコードの決まり。';
const USAGE = '## 使い方\n\n| 流す物 | する事 |\n| --- | --- |\n| `npm ci` | 入れる |\n\n```sh\n# 入れる\nnpm ci\n```';
const more = (body: string) => readme(ABOUT, USAGE, `## 詳しくは\n\n${body}`);
const GOOD = more('- [決まり](rules/)\n- [公式の頁](https://example.com/a#b)');
const lines = (count: number) => `# a\n\n## 使い方\n${'\n- 入れる'.repeat(count - 4)}\n`;

const CASES: [name: string, text: string, red: string[]][] = [
  ['3 つの見出しとリンク', GOOD, []],
  ['BOM と CRLF の付いた同じ物', `\uFEFF${GOOD.replaceAll('\n', '\r\n')}`, []],
  ['書く事が無い見出しを置かない', readme(ABOUT), []],
  ['上に下線を引く形の見出し', 'a\n===\n\nこれは何か\n---\n\n決まり。\n', []],
  ['箇条書きの後の区切り線', readme('## 使い方\n\n- 入れる\n---\n1 回だけ。'), []],
  ['ちょうど 40 行', lines(40), []],
  ['41 行', lines(41), [LENGTH]],
  ['4 つ目の見出し', readme(ABOUT, '## 残る穴\n\n見ていない物がある。'), [SHAPE]],
  ['小さい見出し', readme(ABOUT, USAGE, '### 使い方'), [SHAPE]],
  ['下線を引いた 4 つ目の見出し', readme(ABOUT, '残る穴\n---'), [SHAPE]],
  ['HTML の 4 つ目の見出し', readme(ABOUT, '<h2 align="center">残る穴</h2>'), [SHAPE]],
  ['2 つ目の名前', readme(ABOUT, '# b'), [SHAPE]],
  ['順が逆', readme(USAGE, ABOUT), [SHAPE]],
  ['同じ見出しが 2 回', readme(ABOUT, ABOUT), [SHAPE]],
  ['見出しの外の文', readme('決まり。', USAGE), [SHAPE]],
  ['見出しの無い文だけ', '決まり。', [SHAPE]],
  ['詳しくはに文', more('記録は 1 つ上にある。'), [LINKS]],
  ['詳しくはに、リンクの後の文', more('- [決まり](rules/)：8 個まで'), [LINKS]],
  ['詳しくはに、文の中のリンク', more('[決まり](rules/)を見る。[試験](test/)'), [LINKS]],
  ['詳しくはに、リンクの名前にした文', more('- [決まりは 8 個まで。増やさない](rules/)'), [LINKS]],
  ['詳しくはに、リンクでない場所', more('- `rules/`'), [LINKS]],
  ['詳しくはに、コードの囲み', more('```\n[決まり](rules/)\n```'), [LINKS]],
];

for (const [name, text, red] of CASES) {
  test(`${name}は${red.length ? '赤' : '緑'}`, () => {
    const found = written.filter((rule) => typeof rule.find === 'function' && rule.find(text).length);
    assert.equal(found.length, red.length);
    for (const [at, words] of red.entries()) assert.ok(found[at].message.includes(words));
  });
}

const FILES: [file: string, text: string, red: boolean][] = [
  ['README.md', GOOD, false],
  ['README.md', more('文。'), true],
  ['README.md', lines(41), true],
  ['README.md', readme(ABOUT, '## 残る穴'), true],
  ['src/a/README.md', '決まり。', true],
  ['readme.ja.md', '決まり。', true],
  ['docs/readme-notes.md', '決まり。', false],
];

for (const [file, text, red] of FILES) {
  test(`${file}（${text.length} 字）は、書いた直後と CI の両方で${red ? '赤' : '緑'}`, () => {
    inProject(({ cwd, write }) => {
      write(file, text);
      assert.equal(ci(cwd), red ? EXIT.red : EXIT.green);
      for (const tool_input of [{ file_path: join(cwd, file) }, { command: 'シェルで書いた' }]) {
        const { status, stdout } = runHook('check/after-writing.ts', { cwd, tool_input, duration_ms: 60_000 });
        assert.equal(status, 0);
        assert.equal(stdout.includes('README に書くのは、コードから分からない事だけ'), red);
      }
    });
  });
}
