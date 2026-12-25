#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { report } from '../files/report.mjs';
import { filesAsked } from '../files/walk.mjs';
import { COMMENT_BANNED } from './advice.mjs';
import { bannedCommentLines, mayHoldComments } from './comments.mjs';

report(() => {
  const files = filesAsked().filter(mayHoldComments);
  if (!files.length) throw new Error('見るファイルが無い。使い方: no-comments [<場所>...] [--exclude <場所>]');
  return files.flatMap((path) => bannedCommentLines(path, readFileSync(path, 'utf8')).map((line) => `${path}:${line}`));
}, COMMENT_BANNED);
