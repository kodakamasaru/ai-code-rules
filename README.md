# ai-code-rules

AI が書くプロジェクトで共通に使う決まり。Claude Code のプラグイン 1 つと、GitHub の検査 1 つでできている。公開しているのは、公開の iacview の CI から読むため。

何を止めるかは、[rules/](rules/) のフォルダの名前と、[hooks.json](hooks/hooks.json) を見る。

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

道具が作ったファイルは、`.gitattributes` に `<場所> linguist-generated` と書くと、中身は見ない。横に並んだ数には入る（[GitHub の印](https://docs.github.com/ja/repositories/working-with-files/managing-files/customizing-how-changed-files-appear-on-github)）。

PR には `rules / ` で始まる名前で出る。赤い時にマージを止めるには、[出た名前を全部必須にする](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets#require-status-checks-to-pass-before-merging)。

検査の終わり方：0 は問題なし、1 は決まりに反した所がある、2 は検査が動かなかった。
