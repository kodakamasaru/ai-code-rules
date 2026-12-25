import { globSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const files = globSync('rules/*/rule.mjs', { cwd: join(import.meta.dirname, '..') }).sort();
const rules = await Promise.all(files.map((file) => import(pathToFileURL(join(import.meta.dirname, '..', file)))));

export const WRITTEN = rules.flatMap(({ written = [] }) => written);
export const EDITED = rules.flatMap(({ edited = [] }) => edited);
