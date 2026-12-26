import { spawnSync } from 'node:child_process';
import { commandsIn, decide, readCall } from '../../check/command.ts';

const PUSH = /^git(?:\s+-[Cc]\s+\S+|\s+-\S+)*\s+push(?:\s+(.*))?$/;
const MAIN = /^\+?(?:.*:)?(?:refs\/heads\/)?main$/;

const { cwd, tool_input } = readCall();
const current = () =>
  spawnSync('git', ['-C', cwd, 'symbolic-ref', '--short', '--quiet', 'HEAD'], { encoding: 'utf8' }).stdout.trim();

function goesToMain(push: RegExpMatchArray) {
  const [, ...refs] = (push[1] ?? '').split(/\s+/).filter((word) => word && !word.startsWith('-'));
  if (refs.some((ref) => MAIN.test(ref))) return true;
  return (!refs.length || refs.includes('HEAD')) && current() === 'main';
}

if (commandsIn(tool_input.command).some((command) => command.match(PUSH) && goesToMain(command.match(PUSH)!)))
  decide('deny', 'main への直接 push を止めた。枝を作り、PR を出す。');
