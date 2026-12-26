import { extname, join } from 'node:path';

const { Language, Parser }: typeof import('web-tree-sitter') = await import(
  new URL('web-tree-sitter.js', import.meta.url).href
);

const EXTENSIONS = {
  'tree-sitter-javascript.wasm': ['.js', '.cjs', '.mjs', '.jsx'],
  'tree-sitter-typescript.wasm': ['.ts', '.cts', '.mts'],
  'tree-sitter-tsx.wasm': ['.tsx'],
  'tree-sitter-css.wasm': ['.css'],
};

await Parser.init();
const parser = new Parser();
const languages = await Promise.all(
  Object.entries(EXTENSIONS).map(async ([grammar, extensions]) => ({
    extensions,
    language: await Language.load(join(import.meta.dirname, grammar)),
  })),
);

const languageOf = (file: string) =>
  languages.find(({ extensions }) => extensions.includes(extname(file).toLowerCase()))?.language;
export const isCode = (file: string) => languageOf(file) !== undefined;

export function parse(file: string, text: string) {
  const language = languageOf(file);
  const tree = language && parser.setLanguage(language).parse(text);
  if (!tree) throw new Error(`${file} を読む道具が無い`);
  return tree.rootNode;
}
