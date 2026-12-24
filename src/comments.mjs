import { parseSync } from 'oxc-parser';

const SOURCE_URLS_ONLY = /^\s*(?:\*?\s*https?:\/\/[\x21-\x7e]+\s*)+$/;
const CSS_STRING_OR_COMMENT = /"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\/\*(?<body>[\s\S]*?)\*\//g;

export const SCRIPT = /\.[cm]?[jt]sx?$/;
export const STYLE = /\.css$/;

const isHashbang = (text, { start }) => start === 0 && text.startsWith('#!');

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

export function bannedCommentLines(path, text) {
  const comments = STYLE.test(path) ? styleComments(text) : scriptComments(path, text);
  return comments.filter(({ value }) => !SOURCE_URLS_ONLY.test(value)).map(({ start }) => lineAt(text, start));
}
