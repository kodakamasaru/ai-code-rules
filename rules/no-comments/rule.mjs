const INSTEAD = `- コードがすでに同じことを言っているなら、消すだけでよい
- そうでなければ実装を直す：処理を単純にする、名前や置き場所を変える、型・定数・表で表す、lint やテストにする
- 外部の制約なら、出典の URL だけを残す`;

const COMMENT = `コメント禁止。コメントが要ったのはなぜかを考え、コメントなしで読み手に伝わる実装にする。
${INSTEAD}`;

export const COMMENTS_DROPPED = `コメントを消すだけの編集になっている。どうしてそのコメントが要ったのかを先に考える。
${INSTEAD}
消すだけでよいと決めたら、どの名前や構造が同じことを言っているかを答えに書く。`;

export const RULES = [
  {
    severity: 'error',
    find: { kind: 'comment', not: { regex: String.raw`^(//|/\*+)(\s|\*)*(https?://[!-~]+(\s|\*)*)+/?$` } },
    message: COMMENT,
  },
  {
    severity: 'error',
    files: /\.[cm]?[jt]sx?$/i,
    find: { kind: 'hash_bang_line', not: { regex: '^#!/usr/bin/env node\\s*$' } },
    message: COMMENT,
  },
];
