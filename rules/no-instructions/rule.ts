import type { Written } from '../../check/rules.ts';

const INSTRUCTIONS = `AI や人が読む文書を書いた。文章の決まりには強制力が無い。守ってほしい事が混ざっていないかを 1 文ずつ見て、分ける。
- 守ってほしい事：検査・型・試験・設定にして、ここからは消す
- 使い方・入れ方：残す
- 検査にできない決まりと、コードを読めば分かる事：消す
どの文をどれにしたかを答えに書く。もう分けた後なら、そのまま進む。`;

export const written: Written[] = [
  {
    severity: 'warning',
    files: /(^|\/)((AGENTS|CLAUDE|CLAUDE\.local|README)\.md|\.claude\/rules\/.*\.md)$/,
    message: INSTRUCTIONS,
  },
];
