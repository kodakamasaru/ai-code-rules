# ai-code-rules

AI が書くプロジェクトで共通に使う決まり。Claude Code のプラグイン 2 つと、GitHub の検査 1 つでできている。

**[code-rules](code-rules)：誰にでも効く検査**

| 困り事                             | 効かせる物                                                                                                         | 強さ               | 効く所             |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------ | ------------------ |
| 言い訳のコメント                   | [表](code-rules/rules.mjs)の 1 行目（[ast-grep](https://ast-grep.github.io/)）。JavaScript・TypeScript・CSS を見る | CI で赤            | 検査を入れた所だけ |
| 文章だけの決まり                   | [表](code-rules/rules.mjs)の 2 行目                                                                                | 書いた直後に見直し | 検査を入れた所だけ |
| 調べずに別の AI にコードを書かせる | [prompt 型フック](https://code.claude.com/docs/en/hooks#prompt-based-hooks)                                        | 頼む前に差し戻し   | 全部               |
| PR の題名                          | [action-semantic-pull-request](https://github.com/amannn/action-semantic-pull-request)（GitHub の検査だけ）        | CI で赤            | 検査を入れた所だけ |

**[owner-replies](owner-replies)：このリポジトリの持ち主の好み。** 日本語で返す、返事のたびに iPhone へ通知する。ほかの人は入れなくてよい。

## 口座に 1 回だけ入れる

[claude.ai のプラグイン](https://claude.ai/customize/plugins)で **Add > Add marketplace** に `kodakamasaru/ai-code-rules` と書き、要る物を足して、**Sync automatically** を入れる。[同じ口座でサインインした PC にもクラウドにも届く](https://code.claude.com/docs/en/plugins/loading#synced-plugins)。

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

PR には `rules / comments`（言い訳のコメント）と `rules / title`（PR の題名）の 2 つで出る。赤い時にマージを止めるには、[この 2 つの名前を必須にする](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets#require-status-checks-to-pass-before-merging)。

検査の終わり方：0 は問題なし、1 は決まりに反した所がある、2 は検査が動かなかった。

## 決まりを足す

[code-rules/rules.mjs](code-rules/rules.mjs) に 1 件足す。`error` は CI も赤にし、`warning` は書いた直後に見直させるだけ。`find` は [ast-grep の決まり](https://ast-grep.github.io/reference/rule.html)、`files` はファイルの名前で見る。
