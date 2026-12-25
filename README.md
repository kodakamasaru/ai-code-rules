# ai-code-rules

AI が書くプロジェクトで共通に使う決まり。Claude Code のプラグイン 1 つと、GitHub の検査 1 つでできている。公開しているのは、公開の iacview の CI から読むため。

| 困り事                                  | 効かせる物                                                                                                                 | 強さ                 | 効く所             |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | -------------------- | ------------------ |
| 言い訳のコメント                        | [no-comments](rules/no-comments/)（[ast-grep](https://ast-grep.github.io/)）。JavaScript・TypeScript・CSS を見る           | CI で赤              | 検査を入れた所だけ |
| コメントを消しただけの編集              | [no-comments](rules/no-comments/) の `edited`                                                                              | 問い返す（止めない） | 検査を入れた所だけ |
| 文章だけの決まり                        | [no-instructions](rules/no-instructions/)                                                                                  | 書いた直後に見直し   | 検査を入れた所だけ |
| PR の題名の形と、種類に合わないファイル | [pr-title](rules/pr-title/)（形は [action-semantic-pull-request](https://github.com/amannn/action-semantic-pull-request)） | CI で赤              | 検査を入れた所だけ |
| 調べずに別の AI にコードを書かせる      | [prompt 型フック](https://code.claude.com/docs/en/hooks#prompt-based-hooks)                                                | 頼む前に差し戻し     | 全部               |
| 日本語で返す・返事のたびの通知          | 言葉を受け取るたびに 1 行足すフック                                                                                        | 毎回伝える           | 全部               |

動かす Node は [package.json](package.json) の `engines` の版だけ。違う版では、書いた直後の検査が「動かなかった」と伝える。

## 口座に 1 回だけ入れる

[claude.ai のプラグイン](https://claude.ai/customize/plugins)で **Add > Add marketplace** に `kodakamasaru/ai-code-rules` と書き、出てきた ai-code-rules を足して、**Sync automatically** を入れる。[同じ口座でサインインした PC にもクラウドにも届く](https://code.claude.com/docs/en/plugins/loading#synced-plugins)。

## プロジェクトに検査を入れる

`.github/workflows/rules.yml` に置く。プロジェクトに写す物はこれだけで、あると、書いた直後の見直しも働き始める。

```yaml
on:
  pull_request:
    types: [opened, edited, reopened, synchronize]
permissions:
  contents: read
  pull-requests: read
jobs:
  rules:
    uses: kodakamasaru/ai-code-rules/.github/workflows/rules.yml@<コミットの番号>
```

道具が作ったファイルは、`.gitattributes` に `<場所> linguist-generated` と書くと見ない（[GitHub の印](https://docs.github.com/ja/repositories/working-with-files/managing-files/customizing-how-changed-files-appear-on-github)）。

PR には `rules / comments`（言い訳のコメント）と `rules / title`（PR の題名）の 2 つで出る。題名が docs なら文書（`*.md`・`docs/`）だけ、test なら試験（`*.test.*`・`test/`・`cases/`）だけ、refactor なら試験のほかだけを変えられる。赤い時にマージを止めるには、[この 2 つの名前を必須にする](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets#require-status-checks-to-pass-before-merging)。

検査の終わり方：0 は問題なし、1 は決まりに反した所がある、2 は検査が動かなかった。

## 決まりを足す・直す・消す

`rules/<止める物>/` のフォルダ 1 つだけを触る。`check/` は決まりを流す側で、決まりの中身を知らない。

- `rule.mjs`：`written` は書いた物を見る。`error` は CI も赤にし、`warning` は書いた直後に見直させるだけ。`find` は [ast-grep の決まり](https://ast-grep.github.io/reference/rule.html)、`files` はファイルの名前で見る。`edited` は、編集の前と後を比べて問い返す
- `<フォルダの名前>.test.mjs`：止める例と通す例
- PR の情報を見る決まりは、`rule.mjs` の代わりに `action.yml` を置き、[rules.yml](.github/workflows/rules.yml) から呼ぶ
