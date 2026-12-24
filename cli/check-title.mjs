#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { TYPES, titleProblem } from '../src/title.mjs';

const EXIT = { ok: 0, bad: 1, couldNotRun: 2 };
const title = process.env.PR_TITLE;
const changedFiles = readFileSync(0, 'utf8').split('\0').filter(Boolean);

if (!title || !changedFiles.length) {
  console.error('動かなかった: 環境変数 PR_TITLE に題名、標準入力に git diff --name-only -z の結果が要る');
  process.exitCode = EXIT.couldNotRun;
} else {
  const problem = titleProblem(title, changedFiles);
  const types = Object.entries(TYPES).map(
    ([type, { means, touches }]) => `- ${type}: ${means}（${touches.join('・')}）`,
  );
  if (problem) console.error([`${title}\n${problem}。使える種類（変えてよい物）：`, ...types].join('\n'));
  process.exitCode = problem ? EXIT.bad : EXIT.ok;
}
