import { resolve } from 'node:path';
import { commandsIn, decide, readCall } from '../../check/command.ts';
import { git, NO_COMMIT, projectAround } from '../../check/project.ts';
import { isInstalled, namesAdded, registryName } from './names.ts';
import { lookUp } from './npm.ts';

const VERBS: Record<string, 'run' | 'add' | 'create' | 'other'> = {
  exec: 'run',
  x: 'run',
  dlx: 'run',
  i: 'add',
  install: 'add',
  add: 'add',
  create: 'create',
  init: 'create',
  run: 'other',
  test: 'other',
};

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

function asked([program, ...words]: string[]) {
  const tool = program.match(/(?:^|[\\/])(p?np[mx])(?:\.cmd|\.exe)?$/)?.[1];
  if (!tool) return { adds: false, names: [] };
  if (tool.endsWith('x')) return { adds: false, names: askedToRun(words) };
  const at = words.findIndex((word) => Object.hasOwn(VERBS, word));
  const rest = words.slice(at + 1);
  const verb = at < 0 || (tool === 'pnpm' && words[at] === 'exec') ? 'other' : VERBS[words[at]];
  if (verb === 'run') return { adds: false, names: askedToRun(rest) };
  const plain = rest.filter((word) => !word.startsWith('-'));
  if (verb === 'create')
    return { adds: false, names: plain.slice(0, 1).map((name) => name.replace(/^(?!@)/, 'create-')) };
  return verb === 'add' ? { adds: true, names: plain } : { adds: false, names: [] };
}

const requests = commands.map(asked);
const root = requests.some(({ adds }) => adds) && projectAround(cwd);
const written = root
  ? namesAdded(root, git(root, 'rev-list', '-1', '--ignore-missing', 'HEAD').trim() || NO_COMMIT)
  : [];
const typed = requests.flatMap(({ names }) => names).flatMap((word) => registryName(word) ?? []);
const unknown = [...new Set([...typed, ...written])].filter(
  (name) => !folders.some((folder) => isInstalled(folder, name)),
);

const doubtful = (await Promise.all(unknown.map(lookUp))).filter(({ verdict }) => verdict !== 'known');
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
