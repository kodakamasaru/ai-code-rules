import { homedir } from 'node:os';

const slashed = (path) => path.replaceAll('\\', '/');
const INSTRUCTIONS = /(?:^|\/)(?:(?:agents|claude)(?:\.local)?\.md|\.claude\/rules\/.+\.md)$/i;
const README = /(?:^|\/)readme\.md$/i;

export const isInstructions = (path) => INSTRUCTIONS.test(slashed(path));
export const isReadme = (path) => README.test(slashed(path));
export const isPersonal = (path) => slashed(path).startsWith(`${slashed(homedir())}/.claude/`);
