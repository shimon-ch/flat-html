# vhtml

素朴な HTML 部品群のモノレポ。見本サイトは https://shimon-ch.github.io/vhtml/ 。npm にはまだ公開していない（ADR-0027）。

| パッケージ | 役割 |
|---|---|
| `@shimon-ch/vhtml-vite` | HTML の解析から変換までを担う Vite プラグイン。展開と集約だけを行う |
| `@shimon-ch/vhtml-css` | class なしで使える CSS |
| `@shimon-ch/vhtml-elements` | ネイティブ優先のコンポーネント |
| `@shimon-ch/vhtml-motion` | アニメーション。枠だけ予約 |
| `apps/site` | 見本サイト。GitHub Pages に出す。公開パッケージではない |

## 根底にある問い

> 「これは本当に JS / Custom Element でなければ実現できないのか？」を常に先に問い、答えが No なら足さない。

## 文書

- [docs/design.md](./docs/design.md) — 思想の本文
- [docs/decisions/](./docs/decisions/) — 決定記録（ADR）。1 件 1 ファイル
- [docs/glossary.md](./docs/glossary.md) — 用語集
- [docs/history/](./docs/history/) — 検討の経緯

## 依存の向き

```
vite → css → elements → 消費するサイト
```

一方向。サイト固有の都合をライブラリやツールへ逆流させない。
