# ai-code-rules

AI が書くプロジェクトで共通に使う決まり。**2 つ以上のプロジェクトで実際に使う物だけ**を置く。1 つのプロジェクトにしか意味が無い決まりは、そのプロジェクトに置く。

| 名前                  | する事                                                                                                                                                  |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `no-comments`         | コメントを赤にする。通るのは出典の URL だけ。JavaScript・TypeScript（JSX も）・CSS                                                                      |
| `check-title`         | PR の題名を「種類: 中身」に縛り、種類と変えたファイルが合うかを見る。squash で題名が main の記録になるため                                              |
| `ai-code-rules/biome` | 整形の設定（Biome）                                                                                                                                     |
| Claude Code のフック  | コメントを消しただけの編集に、実装を直したかを問い返す（止めない）。担当を出す頼み文に「先に解いた人：URL」と「効いている決まり：」の行が無ければ止める |

## 検査と整形を使う

コミットの番号で固定して読み込む。上げる時は PR にする。pnpm を使う（npm 12 は git からの読み込みを初めから断る）。

```sh
pnpm add -D "github:kodakamasaru/ai-code-rules#<コミットの番号>" @biomejs/biome
pnpm exec no-comments . --exclude test/fixtures
```

場所は `.` にして、見ない所だけを `--exclude` で書く。見る所を並べると、新しいフォルダを足し忘れても緑になる。

`no-comments` の終わり方は 3 つ：緑 0、赤 1、動かなかった 2。見るファイルが無い時や、コードとして読めない時は、緑にせず 2 を返す。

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
          { "type": "command", "command": "[ \"$CLAUDE_CODE_REMOTE\" != true ] || pnpm install --frozen-lockfile" }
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

**フックは補助。必ず止めたい物は、PR の検査に置く。** 次の時は、何も言わずに動かない。

- `node_modules` が無い（新しい worktree も）。クラウドでは、上の `SessionStart` が始まるたびに入れる
- [クラウド](https://code.claude.com/docs/en/cloud-environments.md)で、リポジトリを 2 つ以上使うセッション、プロジェクトのスレッド、Claude Tag のセッション

## 変える時

`npm run check` と `npm test` が緑であること。

フォルダは決まりごとに分け、コードと試験を同じ所に置く。決まりを足す時は、止まる例と通る例の試験をそばに置く。

- `comments/` コメントの決まり（`no-comments` と、問い返すフック）
- `title/` PR の題名の決まり
- `asking/` 担当を出す時の決まり
- `hooks/` プラグインとして入れた時の、フックの登録だけ
- `biome.json` 整形の設定
