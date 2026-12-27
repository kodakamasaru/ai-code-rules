import type { Node } from 'web-tree-sitter';
import type { Edited, Written } from '../../check/rules.ts';

const INSTEAD = `- コードがすでに同じことを言っているなら、消すだけでよい
- そうでなければ実装を直す：処理を単純にする、名前や置き場所を変える、型・定数・表で表す、lint やテストにする
- 外部の制約なら、出典の URL だけを残す`;

const COMMENT = `コメント禁止。コメントが要ったのはなぜかを考え、コメントなしで読み手に伝わる実装にする。
${INSTEAD}`;

const COMMENTS_DROPPED = `コメントを消すだけの編集になっている。どうしてそのコメントが要ったのかを先に考える。
${INSTEAD}
消すだけでよいと決めたら、どの名前や構造が同じことを言っているかを答えに書く。`;

function split(source: Node) {
  const comments = source.descendantsOfType('comment');
  const edges = comments.flatMap(({ startIndex, endIndex }) => [startIndex, endIndex]);
  const pieces = [source.startIndex, ...edges].map((at) => at - source.startIndex);
  const code = pieces.map((from, at) => (at % 2 ? '' : source.text.slice(from, pieces[at + 1]))).join('');
  return { lines: comments.flatMap((comment) => comment.text.split('\n')).length, code: code.replace(/\s+/g, '') };
}

function onlyDropsComments(before: Node, after: Node) {
  const [old, next] = [split(before), split(after)];
  return next.lines < old.lines && next.code === old.code;
}

export const edited: Edited[] = [{ find: onlyDropsComments, message: COMMENTS_DROPPED }];

export const written: Written[] = [
  {
    severity: 'error',
    find: { kind: 'comment', except: /^\/[/*][\s*]*(https?:\/\/[!-~]+(?![!-~])[\s*]*)+\/?$/ },
    message: COMMENT,
  },
  {
    severity: 'error',
    files: /\.[cm]?[jt]sx?$/i,
    find: { kind: 'hash_bang_line', except: /^#!\/usr\/bin\/env node\s*$/ },
    message: COMMENT,
  },
];
