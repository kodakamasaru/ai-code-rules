import { isUtf8 } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { isCode, parse } from './parsers/parse.ts';
import { git, names } from './project.ts';
import { EDITED, WRITTEN, type Written } from './rules.ts';

export const rootOf = (folder: string) => git(folder, 'rev-parse', '--show-toplevel').trimEnd();
export const filesIn = (folder: string, ...which: string[]) => [
  ...new Set(names(git(folder, 'ls-files', '-coz', '--full-name', ...which))),
];

function textOf(root: string, file: string) {
  const bytes = readFileSync(join(root, file));
  if (!isUtf8(bytes) || bytes.includes(0)) throw new Error(`${file} を UTF-8 の文章として読めない`);
  return bytes.toString();
}

export function lookAtEdit(file: string, ...texts: [before: string, after: string]) {
  if (!isCode(file)) return '';
  const [before, after] = texts.map((text) => parse(file, text));
  return EDITED.filter(({ find }) => find(before, after))
    .map(({ message }) => message)
    .join('\n\n');
}

function generatedAmong(root: string, files: string[]) {
  const answer = execFileSync('git', ['-C', root, 'check-attr', '-z', '--stdin', 'linguist-generated'], {
    encoding: 'utf8',
    input: files.join('\0'),
    maxBuffer: 2 ** 30,
  });
  const parts = names(answer);
  return new Set(parts.filter((_, at) => at % 3 === 0 && parts[at + 2] === 'set'));
}

const appliesTo = (rule: Written, file: string) => !rule.folder && (rule.files ? rule.files.test(file) : isCode(file));

function placesIn(root: string, file: string, find: Written['find']) {
  if (!find) return [file];
  const text = textOf(root, file);
  const lines =
    typeof find === 'function'
      ? find(text)
      : parse(file, text)
          .descendantsOfType(find.kind)
          .filter((node) => !find.except?.test(node.text))
          .map((node) => node.startPosition.row + 1);
  return lines.map((line) => `${file}:${line}`);
}

function foldersAround(root: string, files: string[]) {
  const folders = new Set(files.map((file) => dirname(file)));
  const siblings = filesIn(root, '--exclude-standard', '--', ':/').filter(
    (file) => folders.has(dirname(file)) && existsSync(join(root, file)),
  );
  return Map.groupBy(siblings, (file) => dirname(file));
}

export function look(root: string, files: string[], rules = WRITTEN) {
  const generatedCode = generatedAmong(root, files.filter(isCode));
  const seen = files.filter((file) => !generatedCode.has(file) && rules.some((rule) => appliesTo(rule, file)));
  const folders = foldersAround(root, files);
  const placesOf = (rule: Written) =>
    rule.folder
      ? [...folders].filter(([, inside]) => rule.folder(inside.map((file) => basename(file)))).map(([at]) => `${at}/`)
      : seen.filter((file) => appliesTo(rule, file)).flatMap((file) => placesIn(root, file, rule.find));
  const problems = rules.flatMap((rule) => {
    const places = placesOf(rule);
    return places.length ? `${places.join('\n')}\n${rule.message}` : [];
  });
  return { seen: seen.length, problems: problems.join('\n\n') };
}
