import { readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const NOT_OURS = new Set(['node_modules', '.git']);

export function filesUnder(path, excluded) {
  if (excluded.has(resolve(path))) return [];
  if (!statSync(path).isDirectory()) return [path];
  return readdirSync(path)
    .filter((name) => !NOT_OURS.has(name))
    .flatMap((name) => filesUnder(join(path, name), excluded));
}
