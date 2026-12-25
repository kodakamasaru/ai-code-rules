# ai-code-rules

AI が書くプロジェクトで共通に使う決まり。

| 名前                  | する事                                                                                                                                                                                                                                                                                                                                                                                                        |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `no-comments`         | コメントを赤にする。通るのは出典の URL だけ。JavaScript・TypeScript（JSX も）・CSS                                                                                                                                                                                                                                                                                                                            |
| `no-instructions`     | `AGENTS.md`・`CLAUDE.md`・`.claude/rules/` の文書を赤にし、書いた文を検査・使い方・要らない物に分けさせる                                                                                                                                                                                                                                                                                                     |
| `check-title`         | PR の題名を「種類: 中身」に縛り、種類と変えたファイルが合うかを見る。squash で題名が main の記録になるため                                                                                                                                                                                                                                                                                                    |
| `ai-code-rules/biome` | 整形の設定（Biome）                                                                                                                                                                                                                                                                                                                                                                                           |
| Claude Code のフック  | コメントを消しただけの編集に、実装を直したかを問い返す。AI への頼み事のファイルと README を書いた時に、守ってほしい事が文章になっていないかを問い返す（どちらも止めない）。担当を出す頼み文に「先に解いた人：URL」と「効いている決まり：」の行が無ければ止める。日本語で返すよう伝え、返事を終える時に、通知を送っていない・審査役が今の先頭を通していない PR のマージを頼んでいる、のどちらかなら 1 回止める |

## 検査と整形を使う

pnpm で入れる（npm 12 は git からの読み込みを初めから断る）。

```sh
pnpm add -D "github:kodakamasaru/ai-code-rules#<コミットの番号>" @biomejs/biome
pnpm exec no-comments --exclude test/fixtures
pnpm exec no-instructions
```

何も書かなければ全部を見る。見ない所だけを `--exclude` で書く。

`no-comments` と `no-instructions` の終わり方は 3 つ：緑 0、赤 1、動かなかった 2。見るファイルが無い時や、コードとして読めない時は、緑にせず 2 を返す。

題名は CI で見る。

```sh
git diff --name-only --no-renames -z "$BASE"...HEAD | PR_TITLE="$TITLE" pnpm exec check-title
```

整形は、プロジェクトの `biome.json` に書く。

```json
{ "extends": ["ai-code-rules/biome"] }
```

## フックを使う

入れ方は 2 つ。両方に入れると、同じフックが 2 回動く。

### 自分の口座に入れる

[claude.ai の Plugins](https://claude.ai/customize/plugins) で「Add marketplace」に `kodakamasaru/ai-code-rules` を入れ、`ai-code-rules` をオンにする。口座で使う Claude Code に、[プラグインとして届く](https://code.claude.com/docs/en/plugins/loading.md)。

その PC だけに入れる時は、Claude Code でこう打つ。

```
/plugin install ai-code-rules --marketplace kodakamasaru/ai-code-rules
```

### プロジェクトに入れる

部品として入れた物を、プロジェクトの `.claude/settings.json` から呼ぶ。使う人の口座によらず動く。返事のフック（`replying/`）は人ごとの好みなので、ここには入れない。

```json
{
  "hooks": {
    "SessionStart": [
      {
        "matcher": "startup|resume",
        "hooks": [
          { "type": "command", "command": "[ \"$CLAUDE_CODE_REMOTE\" != true ] || pnpm install --frozen-lockfile" }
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
            "args": ["${CLAUDE_PROJECT_DIR}/node_modules/ai-code-rules/instructions/after-writing.mjs"]
          }
        ]
      }
    ],
    "PreToolUse": [
      {
        "matcher": "Edit|MultiEdit|Write",
        "hooks": [
          {
            "type": "command",
            "command": "node",
            "args": ["${CLAUDE_PROJECT_DIR}/node_modules/ai-code-rules/comments/only-comments-removed.mjs"]
          }
        ]
      },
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

次の時は、止めずに素通りする。

- `node_modules` が無い（新しい worktree も）。クラウドでは、上の `SessionStart` が始まるたびに入れる
- [クラウド](https://code.claude.com/docs/en/cloud-environments.md)で、リポジトリを 2 つ以上使うセッション、プロジェクトのスレッド、Claude Tag のセッション
