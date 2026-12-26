import { isUtf8 } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { Lang, parse, type Rule } from '@ast-grep/napi';
import { EDITED, WRITTEN, type Written } from './rules.ts';

const LANGUAGES: Record<string, string[]> = {
  [Lang.JavaScript]: ['.js', '.cjs', '.mjs', '.jsx'],
  [Lang.TypeScript]: ['.ts', '.cts', '.mts'],
  [Lang.Tsx]: ['.tsx'],
  [Lang.Css]: ['.css'],
};

export const git = (folder: string, ...args: string[]) =>
  execFileSync('git', ['-C', folder, ...args], { encoding: 'utf8', stdio: 'pipe', maxBuffer: 2 ** 30 });
export const names = (output: string) => output.split('\0').filter(Boolean);
export const rootOf = (folder: string) => git(folder, 'rev-parse', '--show-toplevel').trimEnd();
export const filesIn = (folder: string, ...which: string[]) => [
  ...new Set(names(git(folder, 'ls-files', '-coz', '--full-name', ...which))),
];

const languageOf = (file: string) =>
  Object.keys(LANGUAGES).find((name) => LANGUAGES[name].includes(extname(file).toLowerCase()));

function sourceOf(root: string, file: string) {
  const language = languageOf(file);
  if (!language) throw new Error(`${file} を読む道具が無い`);
  const bytes = readFileSync(join(root, file));
  if (!isUtf8(bytes) || bytes.includes(0)) throw new Error(`${file} を UTF-8 の文章として読めない`);
  return parse(language, bytes.toString()).root();
}

export function lookAtEdit(file: string, ...texts: [before: string, after: string]) {
  const language = languageOf(file);
  if (!language) return '';
  const [before, after] = texts.map((text) => parse(language, text).root());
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

const appliesTo = (rule: Written, file: string) =>
  !rule.folder && (rule.files ? rule.files.test(file) : languageOf(file) !== undefined);

const placesIn = (root: string, file: string, find?: Rule) =>
  find
    ? sourceOf(root, file)
        .findAll({ rule: find })
        .map((node) => `${file}:${node.range().start.line + 1}`)
    : [file];

function foldersAround(root: string, files: string[]) {
  const folders = new Set(files.map((file) => dirname(file)));
  const siblings = filesIn(root, '--exclude-standard', '--', ':/').filter(
    (file) => folders.has(dirname(file)) && existsSync(join(root, file)),
  );
  return Map.groupBy(siblings, (file) => dirname(file));
}

export function look(root: string, files: string[], rules = WRITTEN) {
  const generated = generatedAmong(root, files);
  const seen = files.filter((file) => !generated.has(file) && rules.some((rule) => appliesTo(rule, file)));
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
