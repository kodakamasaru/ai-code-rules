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

const inRules = (pattern) => globSync(pattern, { cwd: join(import.meta.dirname, 'rules') });

for (const name of inRules('*')) {
  test(`決まり ${name} に要る物は、rules/${name} にそろっている`, () => {
    const files = inRules(`${name}/*`).map((file) => basename(file));
    assert.equal(files.filter((file) => ['rule.mjs', 'action.yml'].includes(file)).length, 1, '本体が 1 つ要る');
    assert.ok(files.includes(`${name}.test.mjs`), `${name}.test.mjs が要る`);

    const subject = name.split('-').at(-1);
    const knowing = globSync('check/*', { cwd: import.meta.dirname }).filter((file) =>
      readFileSync(join(import.meta.dirname, file), 'utf8')
        .toLowerCase()
        .includes(subject),
    );
    assert.deepEqual(knowing, [], `流す側に ${subject} の事が書いてある。rules/${name} へ移す`);
  });
}
