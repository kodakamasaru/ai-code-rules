#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { COMMENT_BANNED } from '../src/advice.mjs';
import { bannedCommentLines, SCRIPT, STYLE } from '../src/comments.mjs';
import { filesUnder } from '../src/files.mjs';

const EXIT = { clean: 0, banned: 1, couldNotRun: 2 };

function bannedPlaces() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { exclude: { type: 'string', multiple: true, default: [] } },
  });
  const excluded = new Set(values.exclude.map((path) => resolve(path)));
  const files = positionals
    .flatMap((path) => filesUnder(path, excluded))
    .filter((path) => SCRIPT.test(path) || STYLE.test(path));
  if (!files.length) throw new Error('見るファイルが無い。使い方: no-comments <場所>... [--exclude <場所>]');
  return files.flatMap((path) =>
    bannedCommentLines(path, readFileSync(path, 'utf8')).map((line) => `${path.replaceAll('\\', '/')}:${line}`),
  );
}

try {
  const places = bannedPlaces();
  if (places.length) console.error(`${places.join('\n')}\n${places.length} 件\n${COMMENT_BANNED}`);
  process.exitCode = places.length ? EXIT.banned : EXIT.clean;
} catch (error) {
  console.error(`動かなかった: ${error.message}`);
  process.exitCode = EXIT.couldNotRun;
}
