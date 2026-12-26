import { resolve } from 'node:path';
import { commandsIn, decide, readCall } from './command.ts';
import { git, NO_COMMIT, projectAround } from '../../check/project.ts';
import { isInstalled, namesAdded, registryName, withoutOwn } from './names.ts';
import { lookUp } from './npm.ts';

const RUN = ['exec', 'x', 'dlx'];
const ADD = ['i', 'install', 'add'];
const CREATE = ['create', 'init'];
const TAKES_OTHER_WORDS = ['run', 'test'];
const VERBS = [...RUN, ...ADD, ...CREATE, ...TAKES_OTHER_WORDS];

const { cwd, tool_input } = readCall();
const commands = commandsIn(tool_input.command).map((command) => command.split(/\s+/));
const folders = [cwd, ...commands.flatMap(([word, to]) => (word === 'cd' && to ? resolve(cwd, to) : []))];

function askedToRun(words: string[]) {
  const given = words.flatMap((word, at) => {
    if (['-p', '--package'].includes(word)) return words[at + 1] ?? [];
    return word.startsWith('--package=') ? word.slice('--package='.length) : [];
  });
  return given.length ? given : words.filter((word) => !word.startsWith('-')).slice(0, 1);
}

const starterOf = (
  written: string, // https://docs.npmjs.com/cli/v11/commands/npm-init
) =>
  written.replace(/^(@[^/@]+)?\/?([^/@]*)/, (_, scope, name) =>
    [scope, ['create', name].filter(Boolean).join('-')].filter(Boolean).join('/'),
  );

function asked([program, ...words]: string[]): { adds: boolean; names: string[] } {
  if (/(?:^|[\\/])corepack(?:\.cmd)?$/.test(program) && words.length) return asked(words);
  const tool = program.match(/(?:^|[\\/])(p?np[mx])(?:\.cmd|\.exe|@.+)?$/)?.[1];
  if (tool?.endsWith('x')) return { adds: false, names: askedToRun(words) };
  const at = words.findIndex((word) => VERBS.includes(word));
  const [verb, ...rest] = at < 0 ? [''] : words.slice(at);
  const names = rest.filter((word) => !word.startsWith('-'));
  if (!tool || (tool === 'pnpm' && verb === 'exec')) return { adds: false, names: [] };
  if (RUN.includes(verb)) return { adds: false, names: askedToRun(rest) };
  if (CREATE.includes(verb)) return { adds: false, names: names.slice(0, 1).map(starterOf) };
  return ADD.includes(verb) ? { adds: true, names } : { adds: false, names: [] };
}

const requests = commands.map(asked);
const root = projectAround(cwd);
const written =
  root && requests.some(({ adds }) => adds)
    ? namesAdded(root, git(root, 'rev-list', '-1', '--ignore-missing', 'HEAD').trim() || NO_COMMIT)
    : [];
const typed = requests.flatMap(({ names }) => names).flatMap((word) => registryName(word) ?? []);
const unknown = [...new Set([...typed, ...written])].filter(
  (name) => !folders.some((folder) => isInstalled(folder, name)),
);

const outside = root ? withoutOwn(root, unknown) : unknown;

const doubtful = (await Promise.all(outside.map(lookUp))).filter(({ verdict }) => verdict !== 'known');
if (doubtful.length) {
  const facts = doubtful.map((seen) => seen.facts).join('\n\n');
  if (doubtful.every(({ verdict }) => verdict === 'rare'))
    decide('ask', `あまり使われていない部品を取りに行こうとしている。\n\n${facts}`);
  else
    decide(
      'deny',
      `部品を取りに行く前に止めた。公式の頁で名前を見直す。この名前で正しい時と、確かめられなかった時は、持ち主に伝える。部品の名前でない言葉を見ているなら、--filter=a のように = でつなぐ。\n\n${facts}`,
    );
}
