#!/usr/bin/env node
import { report } from '../files/report.mjs';
import { filesAsked } from '../files/walk.mjs';
import { INSTRUCTIONS_BANNED } from './advice.mjs';
import { isInstructions } from './names.mjs';

report(() => {
  const files = filesAsked();
  if (!files.length) throw new Error('見るファイルが無い。使い方: no-instructions [<場所>...] [--exclude <場所>]');
  return files.filter(isInstructions);
}, INSTRUCTIONS_BANNED);
