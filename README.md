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

## 赤のままの部品

PR で足した部品が、あまり使われていない・よく使われる名前に似ている・npm に無い時は、赤になる。緑にする印は無い。持ち主が、赤に出た出どころ・使われている数・似た名前を見て決め、よければ赤のままマージする。次の PR からは、もう入っている名前なので聞かない。上の「全部必須」を入れた時は、[持ち主だけが通り抜けられる設定](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository#granting-bypass-permissions-for-your-branch-or-tag-ruleset)も要る。

## 止め切れない所

どちらも、うっかりを止める物で、わざと避ける道は残る。22.6 より古い Node（20 など）ではフックが始まらず、npm・npx と push のコマンドがどちらも止まる。

main への直接 push：

- [git 2.54](https://github.com/git/git/blob/master/Documentation/RelNotes/2.54.0.adoc) 以上は、[git が送り先を渡してくる所](https://git-scm.com/docs/git-hook)で止めるので、台本の中の push も止まる。抜けるのは、git の検査を飛ばす印を変数や台本に入れた時。
- それより古い git は、コマンドに書いてある `main` と今の枝だけを見る。変数や台本に入れた名前、`--all`、`cd` した先の枝が抜ける。
- どちらでも、`gh api`・GitHub の MCP・画面からの書き込みは止まらない。確実に止めるのは [GitHub のルールセット](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets)。

初めての名前の部品：

- 確かめる名前は、npm の公式の問い合わせ先に送る。送らないのは、もう入っている名前と、リポジトリの中の package.json の `name` と同じ名前。ほかの置き場にある非公開の部品の名前は送られる。
- 取りに行く前に見るのは、npm・pnpm・npx・pnpx で始まるコマンドに書いた名前と、それで入れる時に package.json に足してあった名前。`sudo`・`corepack`・`mise exec` などを前に付けた時と、引用（`bash -c "…"`）・台本・変数の中は見ない。
- PR で見るのは、package.json に足した名前（yarn・bun で足した物も）。上の `rules.yml` を入れたリポジトリだけで動く。
- pip、git や URL から入れる物、部品が連れてくる部品は見ない。使われている数は、わざと増やせる。
- 使われている数と似た名前を引く `api.npmjs.org` は、クラウドの[元から許された先](https://code.claude.com/docs/en/cloud-environments#default-allowed-domains)に無い。足さないと、「似た名前」が「確かめられなかった」になり、似た名前でも、断らずに持ち主に聞く。
