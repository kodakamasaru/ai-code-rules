import { globSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Node } from 'web-tree-sitter';

type LinesIn = (text: string) => number[];
type Nodes = { kind: string; except?: RegExp };
type InFile = { files?: RegExp; find?: Nodes | LinesIn; folder?: undefined };
type InFolder = { folder: (names: string[]) => boolean; find?: undefined };
export type Written = { severity: 'error' | 'warning'; message: string } & (InFile | InFolder);
export type Edited = { find: (before: Node, after: Node) => boolean; message: string };
export type RuleFile = { written?: Written[]; edited?: Edited[] };

const files = globSync('rules/*/rule.ts', { cwd: join(import.meta.dirname, '..') }).sort();
const rules: RuleFile[] = await Promise.all(
  files.map((file) => import(pathToFileURL(join(import.meta.dirname, '..', file)).href)),
);

export const WRITTEN = rules.flatMap(({ written = [] }) => written);
export const EDITED = rules.flatMap(({ edited = [] }) => edited);
