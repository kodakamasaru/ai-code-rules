import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { git, names } from '../../check/project.ts';

const KINDS = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'] as const;
type Manifest = { name?: string } & { [kind in (typeof KINDS)[number]]?: Record<string, string> };

const NAME = /^((?:@[a-z0-9~-][\w.~-]*\/)?[a-z0-9~-][\w.~-]*)(?:@[^/:]*)?$/i;

export const registryName = (written: string) => written.replace(/^.*npm:/, '').match(NAME)?.[1];

function read(manifest: string): Manifest {
  try {
    return JSON.parse(manifest.replace(/^\uFEFF/, ''));
  } catch {
    return {};
  }
}

const namesIn = (manifest: string) => {
  const parsed = read(manifest);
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

export function withoutOwn(root: string, wanted: string[]) {
  if (!wanted.length) return [];
  const own = manifests(git(root, 'ls-files', '-coz', '--exclude-standard'))
    .filter((file) => existsSync(join(root, file)))
    .map((file) => read(readFileSync(join(root, file), 'utf8')).name);
  return wanted.filter((name) => !own.includes(name));
}

export const isInstalled = (folder: string, name: string): boolean =>
  ['node_modules', 'node_modules/.bin'].some((place) => existsSync(join(folder, place, name))) ||
  (dirname(folder) !== folder && isInstalled(dirname(folder), name));
