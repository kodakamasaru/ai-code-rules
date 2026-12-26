import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { afterWriting, ci, EXIT, inProject } from '../../check/trial.ts';
import { written } from './rule.ts';

const readme = (...parts: string[]) => `# a\n\n${parts.join('\n\n')}\n`;
const ABOUT = '## これは何か\n\nAI が書くコードの決まり。';
const USAGE = '## 使い方\n\n| 流す物 | する事 |\n| --- | --- |\n| `npm ci` | 入れる |\n\n```sh\n# 入れる\nnpm ci\n```';
const more = (body: string) => readme(`## 詳しくは\n\n${body}`);
const usage = (body: string) => readme(`## 使い方\n\n${body}`);
const items = (count: number, item = '- 入れる') => usage(Array(count).fill(item).join('\n'));
const GOOD = readme(ABOUT, USAGE, '## 詳しくは\n\n- [決まり](rules/)\n- [公式の頁](https://example.com/a#b)');

const GREEN: [name: string, text: string][] = [
  ['3 つの見出しとリンク', GOOD],
  ['BOM と CRLF の付いた同じ物', `\uFEFF${GOOD.replaceAll('\n', '\r\n')}`],
  [
    '英語の 3 つの見出し',
    readme('## What is this\n\nRules.', '## Usage\n\nRun it.', '## Learn more\n\n- [Rules](rules/)'),
  ],
  ['書く事が無い見出しを置かない', readme(ABOUT)],
  ['下線を引く形の見出し', 'a\n===\n\nこれは何か\n---\n\n決まり。\n'],
  ['箇条書きの後の区切り線', usage('- 入れる\n---\n1 回だけ。')],
  ['番号の一覧の後の区切り線', usage('1. 入れる\n---\n1 回だけ。')],
  ['丸括弧を含む場所', more('- [入口](app/(auth)/login/)\n- [木](https://example.com/wiki/Tree_(graph))')],
  ['ちょうど 40 行', items(36)],
  ['折り返して、ちょうど 40 行', items(18, `- ${'あ'.repeat(60)}`)],
  ['場所の長いリンク', items(36, `- [決まり](https://example.com/${'a'.repeat(200)})`)],
  ['桁をそろえた表', items(36, `| a${' '.repeat(200)} |`)],
];

const RED: [name: string, text: string, line: number][] = [
  ['41 行', items(37), 41],
  ['日本語を長い行に詰めて、折り返すと 41 行', usage(`${'- 入れる\n'.repeat(35)}- ${'あ'.repeat(50)}`), 40],
  ['見出しを太字に替えて 1 行に詰めた長い物', usage(`- ${'**残る穴** 見ていない物がある。'.repeat(150)}`), 5],
  ['4 つ目の見出し', readme(ABOUT, '## 残る穴\n\n見ていない物がある。'), 7],
  ['小さい見出し', readme(ABOUT, '### 使い方'), 7],
  ['下線を引いた 4 つ目の見出し', readme(ABOUT, '残る穴\n---'), 7],
  ['HTML の 4 つ目の見出し', readme(ABOUT, '<h2 align="center">残る穴</h2>'), 7],
  ['日本語と英語の混ざった見出し', readme('## What is this\n\nRules.', '## 使い方'), 7],
  ['2 つ目の名前', readme(ABOUT, '# b'), 7],
  ['順が逆', readme('## 使い方', ABOUT), 5],
  ['同じ見出しが 2 回', readme(ABOUT, ABOUT), 7],
  ['見出しの外の文', readme('決まり。', USAGE), 3],
  ['見出しの無い文だけ', '決まり。', 1],
  ['「詳しくは」の文', more('記録は 1 つ上にある。'), 5],
  ['「Learn more」の文', readme('## Learn more\n\nSee rules.'), 5],
  ['「詳しくは」のリンクの後の文', more('- [決まり](rules/)：8 個まで'), 5],
  ['「詳しくは」の文の中のリンク', more('[決まり](rules/)を見る。[試験](test/)'), 5],
  ['「詳しくは」のリンクの名前にした文', more('- [決まりは 8 個まで。増やさない](rules/)'), 5],
  ['「詳しくは」のリンクでない場所', more('- `rules/`'), 5],
];

const redLines = (text: string) =>
  written.flatMap(({ find }) => {
    assert.ok(typeof find === 'function');
    return find(text);
  });

for (const [name, text] of GREEN) test(`${name}は緑`, () => assert.deepEqual(redLines(text), []));
for (const [name, text, line] of RED) test(`${name}は赤`, () => assert.deepEqual(redLines(text), [line]));

const FILES: [file: string, text: string, red: boolean][] = [
  ['README.ja.md', GOOD, false],
  ['README.md', '決まり。', true],
  ['made/README.ja.md', '道具が作った印を付けた文。', true],
];

for (const [file, text, red] of FILES) {
  test(`${file}「${text.split('\n')[0]}」は、書いた直後と CI の両方で${red ? '赤' : '緑'}`, () => {
    inProject(({ cwd, write }) => {
      write(file, text);
      assert.equal(ci(cwd), red ? EXIT.red : EXIT.green);
      assert.equal(afterWriting(cwd, { file_path: join(cwd, file) }), red);
    });
  });
}
