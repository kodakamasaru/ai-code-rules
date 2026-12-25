import { isUtf8 } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { Lang, parse } from '@ast-grep/napi';
import { RULES } from './rules.mjs';

const LANGUAGES = {
  [Lang.JavaScript]: ['.js', '.cjs', '.mjs', '.jsx'],
  [Lang.TypeScript]: ['.ts', '.cts', '.mts'],
  [Lang.Tsx]: ['.tsx'],
  [Lang.Css]: ['.css'],
};
const GENERATED = ':(top,exclude,attr:linguist-generated)';

export const git = (folder, ...args) =>
  execFileSync('git', ['-C', folder, ...args], { encoding: 'utf8', stdio: 'pipe', maxBuffer: 2 ** 30 });
export const names = (output) => output.split('\0').filter(Boolean);
export const rootOf = (folder) => git(folder, 'rev-parse', '--show-toplevel').trimEnd();
export const filesIn = (folder, ...which) => [
  ...new Set(names(git(folder, 'ls-files', '-coz', '--full-name', ...which, GENERATED))),
];

const languageOf = (file) =>
  Object.keys(LANGUAGES).find((name) => LANGUAGES[name].includes(extname(file).toLowerCase()));

function sourceOf(root, file) {
  const bytes = readFileSync(join(root, file));
  if (!isUtf8(bytes) || bytes.includes(0)) throw new Error(`${file} を UTF-8 の文章として読めない`);
  return parse(languageOf(file), bytes.toString()).root();
}

function split(file, text) {
  const source = parse(languageOf(file), text).root();
  const comments = source.findAll({ rule: { kind: 'comment' } });
  const code = source.commitEdits(comments.map((comment) => comment.replace('')));
  return { lines: comments.flatMap((comment) => comment.text().split('\n')).length, code: code.replace(/\s+/g, '') };
}

export function onlyDropsComments(file, before, after) {
  if (!languageOf(file)) return false;
  const [old, next] = [split(file, before), split(file, after)];
  return next.lines < old.lines && next.code === old.code;
}

const appliesTo = ({ files }, file) => (files ? files.test(file) : languageOf(file) !== undefined);

const placesIn = (root, file, find) =>
  find
    ? sourceOf(root, file)
        .findAll({ rule: find })
        .map((node) => `${file}:${node.range().start.line + 1}`)
    : [file];

export function look(root, files, rules = RULES) {
  const seen = files.filter((file) => rules.some((rule) => appliesTo(rule, file)));
  const problems = rules.flatMap((rule) => {
    const places = seen.filter((file) => appliesTo(rule, file)).flatMap((file) => placesIn(root, file, rule.find));
    return places.length ? `${places.join('\n')}\n${rule.message}` : [];
  });
  return { seen: seen.length, problems: problems.join('\n\n') };
}
