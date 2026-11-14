# Cloudflare Pages公開直前の成果物

予定URL: `https://mixtable.io/poker`（`/poker/`へ301転送）。今回はローカル準備・検証のみで、アップロード、認証、DNS変更は行っていない。
バックアップ: `backups/before_pages_poker_path_20261023_042407_JST/`。

## アップロードするもの

**`dist`フォルダ全体**。`dist/poker`だけを公開ルートにしない。

```
dist/
  _redirects           # /poker → /poker/ のみ
  poker/
    index.html
    404.html
    favicon.svg
    icons.svg
    assets/           # ハッシュ付きJS/CSS
```

ZIPを使う場合は`artifacts/mixtable-poker-pages.zip`。ZIP直下も`_redirects`と`poker/`であり、余計な`dist/`階層はない。
ソース、tests、scripts、backups、node_modules、.env、設定、ソースマップは公開フォルダに含まない。
プレイ可能な元の2人対戦はコンパイル済みのJS/CSSとして維持し、`/poker/?heads-up=1`で利用できる。

## 配置方法についての重要点

Pagesのデプロイはサイト全体の公開物として扱う。**既存のmixtable.ioにトップページ等がある場合、今回のdistだけで既存本番サイトを置き換えない。**
既存サイトの完成した公開ディレクトリへ今回の`poker/`を追加し、既存`_redirects`へ今回の1行を統合した全体をデプロイする。
その際、`/poker /poker/ 301`は既存のワイルドカード転送より前に置く。
既存に`/* /index.html 200`のような全域ルールがある場合は、`/poker/`とそのアセットを捕捉しない範囲へ変更する。
1行の追加だけでは既存の全域ルールとの衝突を解消できないため、統合先のルール全体を確認する。
今回の成果物は`/`のホームページを作成・転送せず、既存ホームページを推測して複製しない。
単独の新規Pagesプロジェクトへ置いた場合、ルート`/`が404でも`/poker/`は表示できる構造。

Pagesのカスタムドメインはホスト名単位。別のPagesプロジェクトに`mixtable.io/poker`というパス付きドメインを登録して部分配置するものではない。
mixtable.ioが別サービスで稼働中なら、既存サイトへの統合または明示的なパス転送基盤が必要。今回はその変更を行わない。
既存のPages Functions/WorkerやRedirect Rulesがこのパスを捕捉している場合は、それらの確認も本番前に必要。

## ユーザーが次に行う操作

### Direct Upload（手元の完成品をアップロード）

1. CloudflareのWorkers & Pagesで、適切なPagesプロジェクトのDirect Uploadを開く。
2. 新規テスト用なら`dist`全体またはZIPをアップロードする。既存サイトなら先に上記の統合を行う。
3. `https://<project>.pages.dev/poker`、再読み込み、ゲーム開始を確認する。
4. 公開すると決めた段階でカスタムドメイン`mixtable.io`を設定する（今回未実施）。既存ドメインの切替は既存サイトを保護してから行う。

既存Git連携プロジェクトではダッシュボードのドラッグ＆ドロップ方式は利用できないため、既存のGitビルド設定を使う。

### Git連携でCloudflare上でビルドする場合

- Build command: `npm run build`
- Build output directory: `dist`（**`dist/poker`ではない**）
- Root directory: この`package.json`のあるプロジェクトディレクトリ
- Node: `.node-version`で24.12.0を指定（ローカル検証と同じ）。必要ならPages環境変数`NODE_VERSION=24.12.0`。
- npm依存はpackage-lock.jsonを使用。アカウント認証やAPIトークンをアプリへ追加する必要はない。

## ローカル検証

```
npm run build
npm run verify:pages
npm test
npm run test:browser -- --production
npm run test:browser:legacy -- --production
npm run preview
```

プレビュー: `http://127.0.0.1:4173/poker`。
ViteのSPAフォールバックに依存せず、distの物理配置を通常の静的サーバーで検証する。
`/poker`の301、`/poker/`のindex、クエリ保持、再読み込み、全アセットのHTTP 200、存在しないJSや開発用パスの404を検査する。
成果物検査結果は`artifacts/pages-package-check.json`、単体テストは`artifacts/pages-unit-results.txt`、ブラウザ結果は`artifacts/browser/`。

Viteのbase、favicon、元の2人対戦へのリンクのみをパス対応し、ゲームルール・配牌・ベット・役評価・精算は変更していない。
Cloudflareの実アカウント・実ドメインではまだ動作検証していない。

検証結果: `npm run build`成功、成果物11ファイルの許可リスト・パス検査成功、既存単体130/130成功。
`/poker`直接アクセス・転送・再読み込みを含む本番ブラウザ検証は新画面31/31、旧画面25/25成功、Consoleエラー0。
ゲーム処理の主要9ファイルは作業前バックアップとハッシュが一致。配牌・ルール・精算の変更なし。

参照:

- [Vite: nested public path](https://vite.dev/guide/build#public-base-path)
- [Pages: static file routing](https://developers.cloudflare.com/pages/configuration/serving-pages/)
- [Pages: redirects](https://developers.cloudflare.com/pages/configuration/redirects/)
- [Pages: Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/)
- [Pages: Node version](https://developers.cloudflare.com/pages/configuration/build-image/)
