# ai-code-rules

AI が書くプロジェクトで共通に使う決まり。検査は 1 つの表（[check/rules.mjs](check/rules.mjs)）にあり、CI と、Claude Code が書いた直後の両方が同じ表を使う。

| 困り事                         | 効かせる物                                                                                                                                                     | 強さ               |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| 言い訳のコメント               | 表の `no-comments`（[ast-grep](https://ast-grep.github.io/)）                                                                                                  | CI で赤            |
| 文章だけの決まり               | 表の `sort-instructions`                                                                                                                                       | 書いた直後に見直し |
| PR の題名                      | [action-semantic-pull-request](https://github.com/amannn/action-semantic-pull-request)                                                                         | CI で赤            |
| 調べずに別の AI に頼む         | Claude Code の [prompt 型フック](https://code.claude.com/docs/en/hooks#prompt-based-hooks)                                                                     | 頼む前に差し戻し   |
| 日本語で返す                   | Claude Code の `language` 設定                                                                                                                                 | 設定               |
| 返事のたびの通知               | [replying/notified.mjs](replying/notified.mjs)                                                                                                                 | 1 回だけ差し戻し   |
| 直した後の再審査なしでのマージ | GitHub の[必須の印](https://docs.github.com/ja/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets) | マージできない     |

## プロジェクトに入れる

```sh
pnpm add -D "github:kodakamasaru/ai-code-rules#<コミットの番号>"
```

1. CI に `pnpm exec ai-code-rules` を足す。見ない所は `--globs '!test/fixtures'`
2. [claude/settings.json](claude/settings.json) の中身を、プロジェクトの `.claude/settings.json` に入れる
3. 題名の検査を呼ぶ

   ```yaml
   on:
     pull_request:
       types: [opened, edited, reopened, synchronize]
   permissions:
     pull-requests: read
   jobs:
     title:
       uses: kodakamasaru/ai-code-rules/.github/workflows/title.yml@<コミットの番号>
   ```

4. main の ruleset で、印 `review` を必須にする。審査が通ったら、審査した側が審査したコミットに付ける。直すとコミットが変わるので、印は付け直しになる

   ```sh
   gh api "repos/{owner}/{repo}/statuses/<審査したコミットの番号>" -f state=success -f context=review
   ```

整形（Biome）は、`biome.json` に `{ "extends": ["ai-code-rules/biome"] }` と書く。

## 決まりを足す

[check/rules.mjs](check/rules.mjs) に 1 件足す。`error` は CI も赤にし、`warning` は書いた直後に見直させるだけ。書き方は [ast-grep の決まり](https://ast-grep.github.io/reference/yaml.html)と同じ。
