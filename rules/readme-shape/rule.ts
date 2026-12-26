import type { Written } from '../../check/rules.ts';

const HEADINGS = ['これは何か', '使い方', '詳しくは'];
const [, , LINKS_ONLY] = HEADINGS;
const MOST_LINES = 40;
const README = /(^|\/)readme(\.[a-z-]+)?\.(md|markdown)$/i;

const FENCED = /^[ \t]*(`{3,}|~{3,})[^`\n]*\n(?:[^]*?\n)??[ \t]*\1[`~]*[ \t]*$/gm;
const HTML_HEADING = /^[ \t]*<h([1-6])\b[^>]*>(.*)$/gim;
const UNDERLINED = /^([^\s#>|*+-].*)\n {0,3}(=+|-+)[ \t]*$/gm;
const HEADING = /^ {0,3}(#{1,6})[ \t]+(.*?)([ \t]+#+)?[ \t]*$/;
const LINK = /^([-*+]\s+)?\[[^\]。]+\]\([^\s()]+\)$/;

const INSTEAD = `README に書くのは、コードから分からない事だけ：何のためにあるか、入れ方、リポジトリの外でする設定。文は、次のどれかにする。
- 何のためにあるか：「これは何か」へ。入れ方と、リポジトリの外でする設定：「使い方」へ
- 動きの説明：ファイル・関数・試験の名前か、止めた時に出る言葉へ移す。そこがもう同じ事を言っているなら、消すだけでよい
- コードや設定が持っている一覧：消す
- 残っている穴：仕事の記録へ移す`;

type Line = { at: number; text: string; kind: 'title' | 'heading' | 'body'; under?: string };

function linesOf(source: string) {
  const text = source
    .replace(/^\uFEFF/, '')
    .replaceAll('\r\n', '\n')
    .trimEnd()
    .replace(FENCED, (code) => code.replace(/^.*$/gm, '`'))
    .replace(HTML_HEADING, (_, level, rest) => `${'#'.repeat(level)} ${rest.replace(/<[^>]*>/g, '')}`)
    .replace(UNDERLINED, (_, heading, line) => `${line.startsWith('=') ? '#' : '##'} ${heading}\n`);
  let titled = false;
  let under: string | undefined;
  return text.split('\n').map((line, index): Line => {
    const [, level, heading] = line.match(HEADING) ?? [];
    const isTitle = level === '#' && !titled;
    titled ||= isTitle;
    if (level && !isTitle) under = level === '##' ? heading : line;
    return { at: index + 1, text: line.trim(), kind: isTitle ? 'title' : level ? 'heading' : 'body', under };
  });
}

const placesOf = (lines: Line[]) => lines.map(({ at }) => at);

function outOfShape(source: string) {
  const left = [...HEADINGS];
  const fits = ({ text, kind, under = '' }: Line) => {
    if (kind === 'body') return !text || under !== '';
    return kind === 'title' || left.splice(0, left.indexOf(under) + 1).length > 0;
  };
  return placesOf(linesOf(source).filter((line) => !fits(line)));
}

const notLinks = (source: string) =>
  placesOf(
    linesOf(source).filter(
      ({ text, kind, under }) => kind === 'body' && under === LINKS_ONLY && text && !LINK.test(text),
    ),
  );

export const written: Written[] = [
  {
    severity: 'error',
    files: README,
    find: outOfShape,
    message: `README の見出しは、名前（# の 1 行）の下に「${HEADINGS.join('」「')}」の 3 つだけ。この順に 1 回ずつで、書く事が無い見出しは置かない。文は必ずどれかの下に置く。\n${INSTEAD}`,
  },
  {
    severity: 'error',
    files: README,
    find: (source) => placesOf(linesOf(source).slice(MOST_LINES, MOST_LINES + 1)),
    message: `README が ${MOST_LINES} 行を超えた。行をつなげて数を減らさず、中身を減らす。\n${INSTEAD}`,
  },
  {
    severity: 'error',
    files: README,
    find: notLinks,
    message: `「${LINKS_ONLY}」に置けるのは、場所へのリンクだけ。1 行に 1 つ、「- [名前](場所)」と書く。前後に文を足さない。\n${INSTEAD}`,
  },
];
