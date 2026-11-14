# frosty-mouse-eb91 の安全な更新手順（2026-10-26）

## 結論

本番デプロイ、プレビューへのアップロード、DNS変更、プロジェクト作成は行っていない。
ユーザー申告の既存プロジェクトは `frosty-mouse-eb91`、現在バージョンの表示は `f7d5acf9`、接続先は `www.mixtable.io`。
この情報だけでPagesとWorkersの区別は確定しない。「バージョンID」はWorkersの可能性があるため、Pages専用の操作をそのまま使わない。

読み取り専用の公開ファイル比較では、wwwのゲーム配布物は手元の最新版と同じ内容だった。現在、同じゲームを再アップロードする必要は見当たらない。

## 公開サイトから確認したこと

- `https://www.mixtable.io/poker/`: HTTP 200。
- `https://www.mixtable.io/`: この環境の取得ではHTTP 404。今回の作業前からの応答であり、変更していない。これを根拠にトップページが存在しないとは判断しない。
- `https://mixtable.io/`: この環境ではDNS名前解決失敗。wwwなしとwwwありの同等性は未確認。
- 公開されている `/poker/` 以下の既知の10ファイルを取得した。
- JS/CSS/SVGの8ファイルはdistとSHA-256が完全一致。起動用JSから参照される新画面・旧画面・共通評価のJS/CSSを含む。
- index.htmlと404.htmlは、Cloudflare Insightsのscriptと空白を除く比較で一致。取得したHTMLを改変せず保存している。
- これはHTTPによる比較で、認証済み管理画面から現在バージョンとの対応を確認したものではない。

## 保存したものと限界

保存先: `backups/production_inventory_20261026_025823/`

- `public-snapshot/poker/`: 取得した公開ファイル10件。
- `public-file-comparison.json`: 各ファイルの取得結果・SHA-256・ローカルとの一致結果。
- `www-poker.html`、`www-poker-status.txt`、`www-root-error.txt`: 調査時の記録。

**この保存物はサイト全体のバックアップではない。**
非公開の `_redirects`・`_headers`、Workerコード、Functions、設定・Bindings、未発見のファイル・パス、外部ストレージは含まない。
公開サイトを巡回して集めたHTMLだけで完全な再配置物を作らない。

ローカルの作業前正常版: `backups/before_production_deploy_20261026_023007_JST/`。
今回ゲームコードは変更していない。

## 今、画面で確認する操作（変更しない）

1. Cloudflareにログインする。
2. 「Workers & Pages」をクリックする。
3. `frosty-mouse-eb91` をクリックする。
4. 種別がWorkersかPagesか、画面の種類表示を確認する。種類が分からなければ、そのページのアドレスとタブ名を控える。認証情報は共有しない。
5. 「デプロイメント / Deployments」をクリックする。
6. `f7d5acf9` の詳細を開く。
7. 表示される完全なID、日時、本番への配信割合または本番表示、詳細ページURLを控える。短縮IDだけに頼らない。
8. 「Settings / 設定」を開き、PagesならCustom domains、WorkersならDomains & Routes等のドメイン表示を確認する。
9. `www.mixtable.io` の接続を記録する。追加・削除・編集ボタンは押さない。
10. 最初の手動配置で使ったZIPまたは公開フォルダをPC内で探し、元のまま別の場所へコピーする。

手動配置の元データが見つからなければ、ここで更新準備を止める。管理画面に全ファイルを取得する機能があると仮定しない。コードのダウンロードができても静的アセット・設定をすべて含むか別途確認が必要。

## 完全な配布物を作る条件と方法

必要なのは、現在の本番バージョンに対応するサイト全体の公開元データと設定。
Workersの場合は既存Workerコード・アセット設定・Bindingsも確認する。

元データ取得後、元データをそのままバックアップしてハッシュ一覧を作り、作業用コピーだけを編集する。
作業用コピーの `poker/` を最新 `dist/poker/` に置き換える。
`poker/`以外の既存ファイルはすべて保持し、ハッシュが変化しないことを確認する。
ルート設定ファイルは既存のものを維持し、 `/poker` の転送が必要なら既存ルール全体と照合して統合する。`dist/_redirects`で上書きしない。
Workerが先にリクエストを処理する構成なら、そのコード・ルーティングも検証する。
既存トップ・他ページ・リダイレクト・ヘッダー・APIと新しいpokerを同時にテストする。
全体フォルダの中身がZIP直下になるように固めたものが、初めて本番更新に使える完全配布物となる。

**現時点ではこの完全配布物は未作成。** 元データがなく、既存ファイルを保持したと証明できないため。
`artifacts/mixtable-poker-pages_20261026_023200.zip` はpoker部分だけ。既存サイト全体をこれで置き換えない。

## 完全配布物ができた後の操作（今は実行しない）

### Pagesであると確認できた場合

1. 既存の `frosty-mouse-eb91` を開く。
2. 「Create a new deployment / 新しいデプロイメントを作成」をクリックする。新しいプロジェクトは作らない。
3. 最初は「Preview / プレビュー」を選ぶ。
4. 検証済みの「サイト全体」のZIPをアップロードする。poker部分のZIPは選ばない。
5. プレビューとして保存・配置する。本番は選ばない。
6. 発行されたプレビューURLでトップ・既存ページ・poker・設定を検証する。
7. 本番更新を行うと決めた時だけ、同じ全体ZIPで既存プロジェクトの新規デプロイメントを作り「Production / 本番」を選ぶ。
8. 保存・配置後、wwwのトップ・既存ページ・pokerを確認する。ドメインとDNSの操作は不要。

Functionsフォルダがある場合、画面ドラッグ＆ドロップでのコンパイルは非対応なので、この手順を使わず既存Functionsを維持できる配置方法を使う。

### Workersであると確認できた場合

Pages用の「新しいデプロイメント」手順を使わない。
既存Workerコード・全アセット・設定を取得してから、そのWorkerに対応する更新方法を決める。
非本番バージョンの作成と本番への配置は別の操作にできるが、画面でその区別と維持される設定を確認する必要がある。
`wrangler deploy` は標準動作で即時本番更新となるため、準備中には実行しない。
今回の情報だけでは、安全なアップロード先ボタンと完全配布物を確定できない。

## ロールバック

現行 `f7d5acf9` を削除しない。デプロイ前に完全IDと対応する正常版を確認する。

- Pages: 対象プロジェクト → Deployments → 現在の正常な本番デプロイの「…」→「Rollback to this deployment」。不具合発生時に対象を再確認して確定する。プレビューデプロイはロールバック先にならない。
- Workers: 対象Worker → Deployments → 戻したいバージョンの「…」→「Rollback」。不具合発生時に正常版の完全IDを確認して確定する。

今はロールバックを実行しない。メニューの有無も認証済み画面で未確認なので「復元を検証済み」とは扱わない。
バージョンの保持は独立したバックアップの代わりにはならない。Workersの外部ストレージはバージョンへの復帰で元に戻らない。

## 公式資料

- Pages Direct Upload: https://developers.cloudflare.com/pages/get-started/direct-upload/
- Pages rollbacks: https://developers.cloudflare.com/pages/configuration/rollbacks/
- Workers versions: https://developers.cloudflare.com/workers/versions-and-deployments/
- Workers rollbacks: https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/
