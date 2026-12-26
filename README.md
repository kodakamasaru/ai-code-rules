# ai-code-rules

## これは何か

AI が書くプロジェクトで共通に使う決まり。Claude Code のプラグイン 1 つと、GitHub の検査 1 つでできている。公開しているのは、公開の iacview の CI から読むため。

何を止めるかは、[rules/](rules/) のフォルダの名前と、[hooks.json](hooks/hooks.json) を見る。止めるのはうっかりで、わざと避ける道は残る。main を確実に守るのは [GitHub のルールセット](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets)。

## 使い方

**口座に 1 回だけ入れる**：[claude.ai のプラグイン](https://claude.ai/customize/plugins)で **Add > Add marketplace** に `kodakamasaru/ai-code-rules` と書き、出てきた ai-code-rules を足して、**Sync automatically** を入れる。[PC にもクラウドにも届く](https://code.claude.com/docs/en/plugins/loading#synced-plugins)。

**プロジェクトに検査を入れる**：`.github/workflows/rules.yml` に置く。これがあると、書いた直後の見直しも働き始める。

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

## 詳しくは

- Node は [package.json](package.json) の `engines` の版で動かす。22.6 より古いとフックが始まらず、npm と push のコマンドが止まる
- 道具が作ったファイルは、`.gitattributes` に `<場所> linguist-generated` と書くと中身を見ない
- 赤い時にマージを止めるには、`rules / ` で始まる検査を[必須にする](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets#require-status-checks-to-pass-before-merging)。必須にした時は、Repository admin を[通り抜けられる人](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository#granting-bypass-permissions-for-your-branch-or-tag-ruleset)に「For pull requests only」で足す
- 足した部品が赤い時に、緑にする印は無い。持ち主が出どころを見て、よければ赤のままマージする
- 初めての部品の名前は、npm の公式の問い合わせ先に送る。リポジトリの中の package.json の `name` と同じ名前は送らない
- クラウドでは `api.npmjs.org` を許した先に足す。無いと、似た名前でも断れず、持ち主に聞く
