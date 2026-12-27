import assert from 'node:assert/strict';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { basename, dirname, extname, join } from 'node:path';
import { test } from 'node:test';
import { git, names } from './check/project.ts';
import type { RuleFile } from './check/rules.ts';

test('コードはフォルダの中にあり、同じフォルダに試験もある', () => {
  const files = names(
    git(import.meta.dirname, 'ls-files', '-coz', '--exclude-standard', '--', ':(exclude,attr:linguist-generated)'),
  ).filter((file) => /\.[cm]?[jt]sx?$/i.test(file) && existsSync(join(import.meta.dirname, file)));
  const isTest = (file: string) => /\.test\.\w+$/.test(file);
  const tested = new Set(files.filter(isTest).map(dirname));
  const code = files.filter((file) => !isTest(file));
  assert.ok(code.length);
  assert.deepEqual(
    files.filter((file) => extname(file) !== '.ts'),
    [],
    'TypeScript（.ts）だけを置く',
  );
  assert.deepEqual(
    code.filter((file) => dirname(file) === '.' || !tested.has(dirname(file))),
    [],
  );
});

const read = (file: string) => readFileSync(join(import.meta.dirname, file), 'utf8');
const inRepo = (pattern: string) => globSync(pattern, { cwd: import.meta.dirname });
const RULES = inRepo('rules/*').map((folder) => basename(folder));

for (const name of RULES) {
  test(`決まり ${name} の本体と試験は、rules/${name} にある`, async () => {
    const files = inRepo(`rules/${name}/*`).map((file) => basename(file));
    assert.ok(files.includes(`${name}.test.ts`), `${name}.test.ts が要る`);
    const bodies = files.filter((file) => ['rule.ts', 'action.yml', 'hook.ts'].includes(file));
    assert.ok(bodies.length, '本体（rule.ts・action.yml・hook.ts のどれか）が要る');

    if (bodies.includes('action.yml'))
      assert.ok(read('.github/workflows/rules.yml').includes(`/rules/${name}\n`), 'rules.yml が呼んでいない');
    for (const file of files.filter((file) => /^(hook|session)\./.test(file)))
      assert.ok(read('hooks/hooks.json').includes(`/rules/${name}/${file}`), `hooks.json が ${file} を呼んでいない`);
    if (bodies.includes('rule.ts')) {
      const { written = [], edited = [] }: RuleFile = await import(`./rules/${name}/rule.ts`);
      assert.ok(written.length + edited.length, 'written も edited も無く、何も見ない');
    }
  });
}

test('流す側に、決まりそのものを書かない', () => {
  const runners = inRepo('check/**/*.ts').filter((file) => !file.endsWith('.test.ts'));
  assert.deepEqual(
    runners.filter((file) => /\b(severity|message):/.test(stripTypeScriptTypes(read(file)))),
    [],
  );
});
