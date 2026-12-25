import { readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const NOT_OURS = new Set(['node_modules', '.git']);

function filesUnder(path, excluded) {
  if (excluded.has(resolve(path))) return [];
  if (!statSync(path).isDirectory()) return [path];
  return readdirSync(path)
    .filter((name) => !NOT_OURS.has(name))
    .flatMap((name) => filesUnder(join(path, name), excluded));
}

export function filesAsked() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { exclude: { type: 'string', multiple: true, default: [] } },
  });
  const excluded = new Set(values.exclude.map((path) => resolve(path)));
  return (positionals.length ? positionals : ['.'])
    .flatMap((path) => filesUnder(path, excluded))
    .map((path) => path.replaceAll('\\', '/'));
}
