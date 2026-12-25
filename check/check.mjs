#!/usr/bin/env node
try {
  const { filesIn, look, rootOf } = await import('./look.mjs');
  const { WRITTEN } = await import('./rules.mjs');
  const root = rootOf('.');
  const mustPass = WRITTEN.filter(({ severity }) => severity === 'error');
  const { seen, problems } = look(root, filesIn(root, '--exclude-standard', '--', ':/'), mustPass);
  if (!seen) throw new Error('見るファイルが 1 つも無い');
  console.error(problems || `${seen} 件を見た。問題なし`);
  process.exitCode = problems ? 1 : 0;
} catch (error) {
  console.error(`検査が動かなかった。緑ではない。\n${error.message}`);
  process.exitCode = 2;
}
