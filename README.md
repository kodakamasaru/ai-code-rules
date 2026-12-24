# ai-code-rules

AI が書くプロジェクトで共通に使う決まり。**2 つ以上のプロジェクトで実際に使う物だけ**を置く。1 つのプロジェクトにしか意味が無い決まりは、そのプロジェクトに置く。

| 名前                     | する事                                                                                                     |
| ------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `no-comments`            | コメントを赤にする。通るのは出典の URL だけ。JavaScript・TypeScript（JSX も）・CSS                         |
| `check-title`            | PR の題名を「種類: 中身」に縛り、種類と変えたファイルが合うかを見る。squash で題名が main の記録になるため |
| `ai-code-rules/biome`    | 整形の設定（Biome）                                                                                        |
| Claude Code のプラグイン | コメントを消しただけの編集に、実装を直したかを問い返す。編集は止めない                                     |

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

## 問い返すフックを使う

プロジェクトの Claude Code の設定に書く。`ref` は 40 文字のコミットの番号。

```json
{
  "extraKnownMarketplaces": {
    "ai-code-rules": {
      "source": { "source": "github", "repo": "kodakamasaru/ai-code-rules", "ref": "<コミットの番号>" }
    }
  },
  "enabledPlugins": { "ai-code-rules@ai-code-rules": true }
}
```

## 変える時

`npm run check` と `npm test` が緑であること。決まりを足す時は、止まる例と通る例を `test/` に足す。
