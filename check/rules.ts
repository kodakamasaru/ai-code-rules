import { globSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Rule, SgNode } from '@ast-grep/napi';

type LinesIn = (text: string) => number[];
type InFile = { folder?: undefined } & ({ files?: RegExp; find?: Rule } | { files: RegExp; find: LinesIn });
type InFolder = { folder: (names: string[]) => boolean; find?: undefined };
export type Written = { severity: 'error' | 'warning'; message: string } & (InFile | InFolder);
export type Edited = { find: (before: SgNode, after: SgNode) => boolean; message: string };
export type RuleFile = { written?: Written[]; edited?: Edited[] };

const files = globSync('rules/*/rule.ts', { cwd: join(import.meta.dirname, '..') }).sort();
const rules: RuleFile[] = await Promise.all(
  files.map((file) => import(pathToFileURL(join(import.meta.dirname, '..', file)).href)),
);

export const WRITTEN = rules.flatMap(({ written = [] }) => written);
export const EDITED = rules.flatMap(({ edited = [] }) => edited);
