import { readFileSync } from 'node:fs';
import { parseSync } from 'oxc-parser';

const SOURCE_URLS_ONLY = /^\s*(?:\*?\s*https?:\/\/[\x21-\x7e]+\s*)+$/;
const CSS_STRING_OR_COMMENT = /"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\/\*(?<body>[\s\S]*?)\*\//g;

const STYLE = /\.css$/;
const SCRIPT_OR_STYLE = /\.(?:[cm]?[jt]sx?|css)$/;

const mayHoldComments = (path) => SCRIPT_OR_STYLE.test(path);

const RUN_WITH_NODE = /^#!\/usr\/bin\/env node\r?\n/;
const isHashbang = (text, { start }) => start === 0 && RUN_WITH_NODE.test(text);

function scriptComments(path, text) {
  const { comments, errors } = parseSync(path, text);
  if (errors.length) throw new Error(`${path} を読めない: ${errors[0].message}`);
  return comments.filter((comment) => !isHashbang(text, comment));
}

const styleComments = (text) =>
  [...text.matchAll(CSS_STRING_OR_COMMENT)]
    .filter((match) => match.groups.body !== undefined)
    .map((match) => ({ value: match.groups.body, start: match.index }));

const lineAt = (text, offset) => text.slice(0, offset).split('\n').length;

export function bannedComments(path) {
  if (!mayHoldComments(path)) return [];
  const text = readFileSync(path, 'utf8');
  const comments = STYLE.test(path) ? styleComments(text) : scriptComments(path, text);
  return comments
    .filter(({ value }) => !SOURCE_URLS_ONLY.test(value))
    .map(({ start }) => `${path}:${lineAt(text, start)}`);
}
