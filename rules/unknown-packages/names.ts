import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { git, names } from '../../check/project.ts';

type Manifest = Record<string, Record<string, string> | undefined>;

const KINDS = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'];
const NAME = /^((?:@[a-z0-9~-][\w.~-]*\/)?[a-z0-9~-][\w.~-]*)(?:@[^/:]*)?$/i;

export const registryName = (written: string) => written.replace(/^.*npm:/, '').match(NAME)?.[1];

const namesIn = (manifest: string) => {
  const parsed: Manifest = JSON.parse(manifest);
  return KINDS.flatMap((kind) => Object.entries(parsed[kind] ?? {}))
    .filter(([, range]) => !/^(file|link|portal|workspace|git|https?|github)\b|^[^:]*\//.test(range))
    .flatMap(([name, range]) => registryName(range.startsWith('npm:') ? range : name) ?? []);
};

const manifests = (files: string) => names(files).filter((file) => basename(file) === 'package.json');

export function namesAdded(root: string, base: string) {
  const changed = new Set([
    ...manifests(git(root, 'diff', '--name-only', '-z', base)),
    ...manifests(git(root, 'ls-files', '-oz', '--exclude-standard')),
  ]);
  const now = [...changed]
    .filter((file) => existsSync(join(root, file)))
    .flatMap((file) => namesIn(readFileSync(join(root, file), 'utf8')));
  if (!now.length) return [];
  const before = manifests(git(root, 'ls-tree', '-rz', '--name-only', '--full-tree', base));
  const known = new Set(before.flatMap((file) => namesIn(git(root, 'show', `${base}:${file}`))));
  return now.filter((name) => !known.has(name));
}

export const isInstalled = (folder: string, name: string): boolean =>
  ['node_modules', 'node_modules/.bin'].some((place) => existsSync(join(folder, place, name))) ||
  (dirname(folder) !== folder && isInstalled(dirname(folder), name));
