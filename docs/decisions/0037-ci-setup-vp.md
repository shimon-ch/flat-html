# ADR-0037: CI は setup-vp で Vite+ を用意し、pnpm を直接使わない

- 状態: 採択（ADR-0007 を補う。置換はしない）
- 日付: 2026-12-15

## 文脈

ADR-0007 は、パッケージ管理の操作を `vp` 経由で行い、直接 pnpm を叩かないと決めた。

CI と配信のワークフローは、これに沿っていなかった。`vp` をこのリポジトリの開発用の依存（`vite-plus`）としてだけ入れていたので、`vp` を使う前に `pnpm install` が要る。そのため、`pnpm/action-setup` で pnpm を、`actions/setup-node` で Node を用意し、`pnpm install` と `pnpm exec vp` を直接書いていた。

Vite+ は、CI 向けに `voidzero-dev/setup-vp` を用意している。Vite+ の文書によると、setup-vp は Vite+ と Node とパッケージマネージャーを用意し、パッケージマネージャーのデータをキャッシュする（[Vite+: Continuous Integration](https://viteplus.dev/guide/ci)）。`vp` は `package.json` の `devEngines.packageManager` を読み、合う版のパッケージマネージャーを必要なときにダウンロードする（[Vite+: Package Manager Selection](https://viteplus.dev/guide/package-management/package-manager-selection)）。リポジトリの外に入れた `vp` は、`vp build`、`vp test`、`vp run` などの開発の操作を、プロジェクトに入っている `vite-plus` に渡す。`vp install` などのパッケージ管理の操作は、外の `vp` が自分で行う（[Vite+: Global CLI](https://viteplus.dev/guide/global-cli)）。

## 決定

- `ci.yml` と `pages.yml` は、`voidzero-dev/setup-vp` で Vite+、Node 26、pnpm を用意する。`pnpm/action-setup` と `actions/setup-node` は使わない
- setup-vp の版は正確に固定する。今は `v1.21.2`（`vite-plus` 1.10.0 の `vp migrate` が書き込む版）。`v1` タグは使わない。文書によると、`v1` タグはもう更新されない
- 依存は setup-vp に入れさせず（`run-install: false`）、`vp install --frozen-lockfile` を別の段で行う。lockfile を変えないことを、ワークフローの字面で分かるようにする
- ワークフローの中の操作は、すべて `vp` で書く（`vp install`、`vp exec`、`vp run`、`vp check` など）

## 理由

- ADR-0007 の「直接 pnpm を叩かない」が、CI でも成り立つ
- pnpm の版の出どころが `devEngines.packageManager` の 1 か所だけになる。pnpm と Node を別々に用意する段が要らない
- 検査、テスト、ビルドに使う道具の版は、lockfile に記録した `vite-plus` のまま変わらない

## 却下した選択肢

- `pnpm/action-setup` と `actions/setup-node` を続ける: `vp` を使う前に pnpm を直接叩く段が残る
- setup-vp に依存を入れさせる（`run-install` の既定）: lockfile を変えないかどうかが、パッケージマネージャーの CI での既定の振る舞いに頼ることになる
- `v1` タグで参照する: 文書によると、もう更新されない

## 影響

- 配信のワークフローは main への push でしか走らない。setup-vp に替えた配信の段が通るかは、取り込んだ後の最初の配信で確かめる。同じ準備の段は、PR の CI（`ci.yml`）で先に確かめられる
- setup-vp の版は自動では上がらない。`vp migrate` が書き換えるのは `v1` タグの参照だけで、正確な版はそのまま残る。上げるときは手で書き換えるか、Dependabot の `github-actions` で更新する
- `vp install` は、setup-vp が入れた外の `vp` が自分で行う。その `vp` の版は lockfile ではなく setup-vp が決める。pnpm の版は、どちらの `vp` でも `devEngines.packageManager` で決まる
- 手元では、リポジトリの外に入れた `vp` でも、`pnpm exec vp` でも、開発の操作には同じ `vite-plus` が使われる
