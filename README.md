# ai-code-rules

## これは何か

AI が書くプロジェクトで共通に使う決まり。公開しているのは、公開の iacview の CI から読むため。

止めるのはうっかりで、わざと避ける道は残る。main を確実に守るのは [GitHub のルールセット](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets)。

## 使い方

**口座に 1 回だけ入れる**：[claude.ai のプラグイン](https://claude.ai/customize/plugins)で **Add > Add marketplace** に `kodakamasaru/ai-code-rules` と書き、出てきた ai-code-rules を足して、**Sync automatically** を入れる。[PC にもクラウドにも届く](https://code.claude.com/docs/en/plugins/loading#synced-plugins)。

**プロジェクトに検査を入れる**：`.github/workflows/rules.yml` に置く。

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

**GitHub の設定**：赤い時にマージを止めるには、`rules / ` で始まる検査を[必須にする](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets#require-status-checks-to-pass-before-merging)。必須にした時は、Repository admin を[通り抜けられる人](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository#granting-bypass-permissions-for-your-branch-or-tag-ruleset)に「For pull requests only」で足す。

**クラウドの環境の設定**：[設定の画面](https://code.claude.com/docs/en/cloud-environments#configure-your-environment)で、Allowed domains に `api.npmjs.org` を足し、Setup script に貼る：`curl -fsSLo /tmp/setup.ts https://raw.githubusercontent.com/kodakamasaru/ai-code-rules/main/cloud/setup.ts && node /tmp/setup.ts || true`

## 詳しくは

- [止める決まり](rules/)
- [いつ動くか](hooks/hooks.json)
