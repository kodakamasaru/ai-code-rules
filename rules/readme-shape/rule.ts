import type { Written } from '../../check/rules.ts';

const JAPANESE = ['これは何か', '使い方', '詳しくは'];
const ENGLISH = ['What is this', 'Usage', 'Learn more'];
const MOST_ROWS = 40;
const ROW_WIDTH = 100;
const README = /(^|\/)readme(\.[a-z-]+)?\.(md|markdown)$/i;

const FENCED = /^[ \t]*(`{3,})[^`\n]*\n(?:[^]*?\n)??[ \t]*\1`*[ \t]*$/gm;
const HTML_HEADING = /^[ \t]*<h([1-6])\b[^>]*>(.*)$/gim;
const UNDERLINED = /^(?!\d+[.)] )([^\s#>|*+-].*)\n {0,3}(=+|-+)[ \t]*$/gm;
const HEADING = /^ {0,3}(#{1,6})[ \t]+(.*?)[ \t]*$/;
const LINK_TARGET = /\]\((?:[^\s()]|\([^\s()]*\))+\)/g;
const LINK = new RegExp(String.raw`^\s*([-*+]\s+)?\[[^\]。]+${LINK_TARGET.source}\s*$`);

const listed = (names: string[]) => `「${names.join('」「')}」`;

const MESSAGE = `README が決まった形から外れている（上は、外れた行）。
- 見出しは、名前（# の 1 行）の下に${listed(JAPANESE)}の 3 つだけ。英語で書くなら${listed(ENGLISH)}。この順に 1 回ずつで、書く事が無い見出しは置かない。文は必ずどれかの下に置く
- 長さは ${MOST_ROWS} 行まで。長い行は、全角 ${ROW_WIDTH / 2} 字（半角 ${ROW_WIDTH} 字）で折り返した行数で数える
- ${listed([JAPANESE[2]])}に置けるのは、場所へのリンクだけ。1 行に 1 つ、「- [名前](場所)」と書く
README に書くのは、コードを開かずに知りたい事だけ。文は、次のどれかにする。
- 何のためにあるか・何に使えるか（対応する物の名前）：${listed([JAPANESE[0]])}へ。入れ方と、リポジトリの外でする設定：${listed([JAPANESE[1]])}へ
- 動きの説明：ファイル・関数・試験の名前か、止めた時に出る言葉へ移す。そこがもう同じ事を言っているなら、消すだけでよい
- 使えるかの判断に要らない一覧で、コードや設定が持っている物：消す
- 残っている穴：仕事の記録へ移す`;

const withPlainHeadings = (text: string) =>
  text
    .replace(FENCED, (code) => code.replace(/^.*$/gm, '`'))
    .replace(HTML_HEADING, (_, level, rest) => `${'#'.repeat(level)} ${rest.replace(/<[^>]*>/g, '')}`)
    .replace(UNDERLINED, (_, name, line) => `${line.startsWith('=') ? '#' : '##'} ${name}\n`);

function rowsOf(line: string) {
  const shown = line.replace(LINK_TARGET, ']').replace(/([ -])\1+/g, '$1');
  const width = shown.replace(/[^\x00-\xff]/g, 'xx').length;
  return Math.max(1, Math.ceil(width / ROW_WIDTH));
}

function linesOutOfShape(source: string) {
  const text = source
    .replace(/^\uFEFF/, '')
    .replaceAll('\r\n', '\n')
    .trimEnd();
  let rows = 0;
  const overflowing = text.split('\n').findIndex((line) => (rows += rowsOf(line)) > MOST_ROWS);

  const lines = withPlainHeadings(text).split('\n');
  const names = lines.some((line) => ENGLISH.includes(line.match(HEADING)?.[2] ?? '')) ? ENGLISH : JAPANESE;
  const left = [...names];
  let titled = false;
  let under = '';
  const fits = (line: string) => {
    const [, level, name] = line.match(HEADING) ?? [];
    if (!level) return !line.trim() || (under !== '' && (under !== names[2] || LINK.test(line)));
    if (level === '#' && !titled) {
      titled = true;
      return true;
    }
    under = level === '##' ? name : line;
    return left.splice(0, left.indexOf(under) + 1).length > 0;
  };
  return lines.flatMap((line, at) => (fits(line) && at !== overflowing ? [] : at + 1));
}

export const written: Written[] = [{ severity: 'error', files: README, find: linesOutOfShape, message: MESSAGE }];
