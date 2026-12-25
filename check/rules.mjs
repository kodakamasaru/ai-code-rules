const COMMENT = `コメント禁止。コメントが要ったのはなぜかを考え、コメントなしで読み手に伝わる実装にする。
- コードがすでに同じことを言っているなら、消すだけでよい
- そうでなければ実装を直す：処理を単純にする、名前や置き場所を変える、型・定数・表で表す、lint やテストにする
- 外部の制約なら、出典の URL だけを残す`;

const INSTRUCTIONS = `AI や人が読む文書を書いた。文章の決まりには強制力が無い。守ってほしい事が混ざっていないかを 1 文ずつ見て、分ける。
- 守ってほしい事：検査・型・試験・設定にして、ここからは消す
- 使い方・入れ方：残す
- 検査にできない決まりと、コードを読めば分かる事：消す
どの文をどれにしたかを答えに書く。もう分けた後なら、そのまま進む。`;

export const RULES = [
  {
    id: 'no-comments',
    severity: 'error',
    languages: ['JavaScript', 'TypeScript', 'Tsx', 'Css'],
    rule: { kind: 'comment', not: { regex: String.raw`^(//|/\*+)(\s|\*)*(https?://[!-~]+(\s|\*)*)+/?$` } },
    message: COMMENT,
  },
  {
    id: 'sort-instructions',
    severity: 'warning',
    languages: ['Markdown'],
    files: ['**/{AGENTS,CLAUDE,CLAUDE.local,README}.md', '**/.claude/rules/**/*.md'],
    rule: { kind: 'document' },
    message: INSTRUCTIONS,
  },
];
