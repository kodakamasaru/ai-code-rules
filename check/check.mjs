#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { arch, argv, platform } from 'node:process';
import { RULES } from './rules.mjs';

const PROGRAMS = {
  win32: `@ast-grep/cli-win32-${arch}-msvc/ast-grep.exe`,
  linux: `@ast-grep/cli-linux-${arch}-gnu/ast-grep`,
  darwin: `@ast-grep/cli-darwin-${arch}/ast-grep`,
};
const program = createRequire(import.meta.url).resolve(PROGRAMS[platform]);
const inlineRules = RULES.flatMap(({ languages, ...rule }) =>
  languages.map((language) => JSON.stringify({ ...rule, language })),
).join('\n---\n');

export function problemsIn(args) {
  const everywhere = ['--no-ignore', 'hidden', '--globs', '!.git'];
  const scan = ['scan', '--json=compact', '--inline-rules', inlineRules, ...everywhere, ...args];
  const { status, stdout, stderr } = spawnSync(program, scan, { encoding: 'utf8', maxBuffer: 2 ** 30 });
  if (!stdout) throw new Error(`ast-grep が動かなかった（${status}）: ${stderr}`);
  const found = JSON.parse(stdout);
  return RULES.map(({ id, message }) => {
    const places = found
      .filter(({ ruleId }) => ruleId === id)
      .map(({ file, range }) => `${file}:${range.start.line + 1}`);
    return places.length ? `${places.join('\n')}\n${message}` : '';
  })
    .filter(Boolean)
    .join('\n\n');
}

if (import.meta.main) {
  const problems = problemsIn(['--min-severity', 'error', ...argv.slice(2)]);
  if (problems) console.error(problems);
  process.exitCode = problems ? 1 : 0;
}
