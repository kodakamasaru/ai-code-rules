#!/usr/bin/env node
import { BANS } from './bans.mjs';
import { filesAsked } from './walk.mjs';

const EXIT = { clean: 0, banned: 1, couldNotRun: 2 };

try {
  const files = filesAsked();
  if (!files.length) throw new Error('見るファイルが無い。使い方: ai-code-rules [<場所>...] [--exclude <場所>]');
  const found = BANS.map(({ placesIn, advice }) => ({ places: files.flatMap(placesIn), advice }));
  const reds = found.filter(({ places }) => places.length);
  for (const { places, advice } of reds) console.error(`${places.join('\n')}\n${places.length} 件\n${advice}\n`);
  process.exitCode = reds.length ? EXIT.banned : EXIT.clean;
} catch (error) {
  console.error(`動かなかった: ${error.message}`);
  process.exitCode = EXIT.couldNotRun;
}
