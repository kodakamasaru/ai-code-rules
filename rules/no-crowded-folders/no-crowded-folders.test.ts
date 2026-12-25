import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { afterWriting, ci, EXIT, inProject } from '../../check/trial.ts';

const NINE = [...'abcdefghi'].map((name) => `${name}.ts`);
const EIGHT = NINE.slice(1);
const CASES: [name: string, files: string[], crowded: boolean][] = [
  ['8 個', EIGHT, false],
  ['9 個', NINE, true],
  ['種類の違う 9 個', [...EIGHT, 'a.json'], true],
  ['8 個と、その試験 8 個', EIGHT.flatMap((file) => [file, file.replace('.ts', '.test.ts')]), false],
  ['8 個の画面と、その試験 8 個', EIGHT.flatMap((file) => [`${file}x`, file.replace('.ts', '.test.ts')]), false],
  ['元のファイルが無い試験を入れて 9 個', [...EIGHT, 'a.test.ts'], true],
  ['8 個とフォルダ 2 個', [...EIGHT, 'one/a.ts', 'two/a.ts'], false],
];

for (const folder of ['src', 'src/deep/er']) {
  for (const [name, files, crowded] of CASES) {
    test(`${folder} に${name}は${crowded ? '赤' : '緑'}`, () => {
      inProject(({ cwd, write }) => {
        for (const file of files) write(`${folder}/${file}`, '{}');
        assert.equal(ci(cwd), crowded ? EXIT.red : EXIT.green);
        assert.equal(afterWriting(cwd, { file_path: join(cwd, folder, files[0]) }), crowded);
        assert.equal(afterWriting(cwd, { command: 'シェルで書いた' }), crowded);
      });
    });
  }
}

test('根元も数える', () => {
  inProject(({ cwd, write }) => {
    for (const file of NINE) write(file, '{}');
    assert.equal(ci(cwd), EXIT.red);
    assert.equal(afterWriting(cwd, { file_path: join(cwd, 'a.ts') }), true);
  });
});
