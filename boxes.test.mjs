import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { test } from 'node:test';

test('コードはフォルダの中にあり、同じフォルダに試験もある', () => {
  const files = globSync('**/*.?(c|m)[jt]s?(x)', { cwd: import.meta.dirname, exclude: ['node_modules/**'] });
  const isTest = (file) => /\.test\.\w+$/.test(file);
  const tested = new Set(files.filter(isTest).map(dirname));
  const code = files.filter((file) => !isTest(file));
  assert.ok(code.length);
  assert.deepEqual(
    code.filter((file) => dirname(file) === '.' || !tested.has(dirname(file))),
    [],
  );
});

const read = (file) => readFileSync(join(import.meta.dirname, file), 'utf8');
const inRepo = (pattern) => globSync(pattern, { cwd: import.meta.dirname });
const RULES = inRepo('rules/*').map((folder) => basename(folder));

for (const name of RULES) {
  test(`決まり ${name} の本体と試験は、rules/${name} にある`, async () => {
    const files = inRepo(`rules/${name}/*`).map((file) => basename(file));
    const bodies = files.filter((file) => ['rule.mjs', 'action.yml'].includes(file));
    assert.equal(bodies.length, 1, `本体（rule.mjs か action.yml）が 1 つ要る`);
    assert.ok(files.includes(`${name}.test.mjs`), `${name}.test.mjs が要る`);

    if (bodies[0] === 'action.yml') {
      assert.ok(read('.github/workflows/rules.yml').includes(`/rules/${name}\n`), 'rules.yml が呼んでいない');
    } else {
      const { written = [], edited = [] } = await import(`./rules/${name}/rule.mjs`);
      assert.ok(written.length + edited.length, 'written も edited も無く、何も見ない');
    }
  });
}

test('流す側に、決まりそのものを書かない', () => {
  const runners = inRepo('check/*').filter((file) => !file.endsWith('.test.mjs'));
  assert.deepEqual(
    runners.filter((file) => /\b(severity|message):/.test(read(file))),
    [],
  );
});
