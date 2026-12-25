# ai-code-rules

AI が書くプロジェクトで共通に使う決まり。**2 つ以上のプロジェクトで実際に使う物だけ**を置く。1 つのプロジェクトにしか意味が無い決まりは、そのプロジェクトに置く。

| 名前                     | する事                                                                                                                                                  |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `no-comments`            | コメントを赤にする。通るのは出典の URL だけ。JavaScript・TypeScript（JSX も）・CSS                                                                      |
| `check-title`            | PR の題名を「種類: 中身」に縛り、種類と変えたファイルが合うかを見る。squash で題名が main の記録になるため                                              |
| `ai-code-rules/biome`    | 整形の設定（Biome）                                                                                                                                     |
| Claude Code のプラグイン | コメントを消しただけの編集に、実装を直したかを問い返す（止めない）。担当を出す頼み文に「先に解いた人：URL」と「効いている決まり：」の行が無ければ止める |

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

部品として入れた物を、プロジェクトの `.claude/settings.json` から呼ぶ。リポジトリに入る設定なので、手元でも、クラウドのセッションでも動く（[公式の頁](https://code.claude.com/docs/en/cloud-environments.md)）。利用者ごとの設定（`~/.claude`）は、その PC でしか動かない。

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Edit|MultiEdit|Write",
        "hooks": [
          {
            "type": "command",
            "command": "node",
            "args": ["${CLAUDE_PROJECT_DIR}/node_modules/ai-code-rules/hooks/only-comments-removed.mjs"]
          }
        ]
      },
      {
        "matcher": "Agent",
        "hooks": [
          {
            "type": "command",
            "command": "node",
            "args": ["${CLAUDE_PROJECT_DIR}/node_modules/ai-code-rules/hooks/looked-before-asking.mjs"]
          }
        ]
      }
    ]
  }
}
```

部品を入れる前（`node_modules` が無い時）は動かない。クラウドでは、環境の準備の台本で `pnpm install` を流しておく。

手元だけなら、プラグインとしても入れられる。リポジトリの設定に書いたプラグインは、[クラウドのセッションでは入らない](https://code.claude.com/docs/en/plugins/loading.md)。

## 変える時

`npm run check` と `npm test` が緑であること。決まりを足す時は、止まる例と通る例を `test/` に足す。
