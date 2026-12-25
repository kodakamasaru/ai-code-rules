# ai-code-rules

AI が書くプロジェクトで共通に使う決まり。

| 名前                  | する事                                                                                                                                                                                                             |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ai-code-rules`       | 2 つを赤にし、直し方を出す。コメント（通るのは出典の URL だけ。JavaScript・TypeScript（JSX も）・CSS）と、AI への頼み事のファイル（`AGENTS.md`・`CLAUDE.md`・`.claude/rules/` の文書）                             |
| `check-title`         | PR の題名を「種類: 中身」に縛り、種類と変えたファイルが合うかを見る。squash で題名が main の記録になるため                                                                                                         |
| `ai-code-rules/biome` | 整形の設定（Biome）                                                                                                                                                                                                |
| Claude Code のフック  | 赤になる物を書いた直後に、同じ直し方を伝える（止めない）。README を書いた時も、守ってほしい事が文章になっていないかを問い返す。担当を出す頼み文に「先に解いた人：URL」と「効いている決まり：」の行が無ければ止める |

## 検査と整形を使う

pnpm で入れる（npm 12 は git からの読み込みを初めから断る）。

```sh
pnpm add -D "github:kodakamasaru/ai-code-rules#<コミットの番号>" @biomejs/biome
pnpm exec ai-code-rules --exclude test/fixtures
```

何も書かなければ全部を見る。見ない所だけを `--exclude` で書く。

終わり方は 3 つ：緑 0、赤 1、動かなかった 2。見るファイルが無い時や、コードとして読めない時は、緑にせず 2 を返す。

題名は CI で見る。

```sh
git diff --name-only --no-renames -z "$BASE"...HEAD | PR_TITLE="$TITLE" pnpm exec check-title
```

整形は、プロジェクトの `biome.json` に書く。

```json
{ "extends": ["ai-code-rules/biome"] }
```

## フックを使う

部品として入れた物を、プロジェクトの `.claude/settings.json` から呼ぶ。利用者ごとの設定（`~/.claude`）は、その PC でしか動かない。

```json
{
  "hooks": {
    "SessionStart": [
      {
        "matcher": "startup|resume",
        "hooks": [
          {
            "type": "command",
            "command": "[ \"$CLAUDE_CODE_REMOTE\" != true ] || pnpm install --frozen-lockfile"
          }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Edit|MultiEdit|Write",
        "hooks": [
          {
            "type": "command",
            "command": "node",
            "args": ["${CLAUDE_PROJECT_DIR}/node_modules/ai-code-rules/check/after-writing.mjs"]
          }
        ]
      }
    ],
    "PreToolUse": [
      {
        "matcher": "Agent",
        "hooks": [
          {
            "type": "command",
            "command": "node",
            "args": ["${CLAUDE_PROJECT_DIR}/node_modules/ai-code-rules/asking/looked-before-asking.mjs"]
          }
        ]
      }
    ]
  }
}
```

次の時は、何も言わずに動かない。

- `node_modules` が無い（新しい worktree も）。クラウドでは、上の `SessionStart` が始まるたびに入れる
- [クラウド](https://code.claude.com/docs/en/cloud-environments.md)で、リポジトリを 2 つ以上使うセッション、プロジェクトのスレッド、Claude Tag のセッション
