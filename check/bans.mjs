import { COMMENT_BANNED } from '../comments/advice.mjs';
import { bannedComments } from '../comments/comments.mjs';
import { INSTRUCTIONS_BANNED, README_WRITTEN } from '../instructions/advice.mjs';
import { isInstructions, isReadme } from '../instructions/names.mjs';

const named = (isBanned) => (path) => (isBanned(path) ? [path] : []);

export const BANS = [
  { placesIn: bannedComments, advice: COMMENT_BANNED },
  { placesIn: named(isInstructions), advice: INSTRUCTIONS_BANNED },
];
export const ASKED_AFTER_WRITING = [...BANS, { placesIn: named(isReadme), advice: README_WRITTEN }];
