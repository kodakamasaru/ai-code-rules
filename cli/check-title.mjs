#!/usr/bin/env node
import { TYPES, titleProblem } from '../src/title.mjs';

const EXIT = { ok: 0, bad: 1, couldNotRun: 2 };
const title = process.env.PR_TITLE;

if (!title) {
  console.error('動かなかった: 環境変数 PR_TITLE に題名が無い');
  process.exitCode = EXIT.couldNotRun;
} else {
  const problem = titleProblem(title);
  const types = Object.entries(TYPES).map(([type, meaning]) => `- ${type}: ${meaning}`);
  if (problem) console.error([`${title}\n${problem}。使える種類：`, ...types].join('\n'));
  process.exitCode = problem ? EXIT.bad : EXIT.ok;
}
