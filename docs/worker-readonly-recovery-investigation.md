# 現行Workerの読み取り専用保全調査

調査日: 2026-10-26。Worker: `frosty-mouse-eb91`。
ユーザー申告のバージョン表示: `f7d5acf9`。管理APIでの完全ID・配信中バージョンとの照合は未実施。

## 結果

サイト全体の復元が可能な完全バックアップはまだ取得できていない。
新しいサイト全体のデプロイ用フォルダも作っていない。
公開ファイルのコピーだけを完全配布物と扱うことはできない。
アップロード、Deploy、Rollback、削除、DNS変更、公開設定変更は行っていない。

## 今回保存した公開応答

保存先: `backups/public_readonly_20261026_043029/`。

- `www/poker/`: 公開されている既知の10ファイル。
- `www/robots.txt`: HTTP 200の取得内容。Cloudflare管理の記述があり、元のアップロード物に含まれていたとは限らない。
- `inventory.json`: URL、ステータス、最終URL、Content-Type、SHA-256、保存先、取得日時。`VersionVerified:false`、`CompleteSiteBackup:false`を明記。
- `comparison.json`: dist・前回public-snapshotとの比較。

公開Poker10件は前回public-snapshotとすべてハッシュ一致。
うちJS4・CSS2・SVG2の8件はdistとも完全一致。
HTML2件は前回と同様Cloudflare解析スクリプトが挿入されており、そのままのバイト列を保管した。
既存のPoker用ZIPも前回全11件がdistと一致しているので、上記8件はZIP内容とも一致する。
`/`、`/index.html`、`/sitemap.xml`は今回のHTTP取得で404。robots.txtにも追加のサイトマップ指定はない。
404や公開リンクがないことは、他のアセットが存在しない証明にはならない。
この取得はwwwホストに対するもので、wwwなしのmixtable.io全体やVersion f7d5acf9を固定した取得ではない。

## 公式に確認できた読み取りAPI

下記はすべてGET。アカウントID・適切な読み取り認証が必要。本環境にはその認証がないため、実アカウントへの呼び出しはしていない。
認証トークン、Cookie、秘密値をチャットや調査ログへ貼り付けない。

| 目的 | APIパス（https://api.cloudflare.com/client/v4 配下） | 限界 |
|---|---|---|
| 配信中のデプロイとバージョンの照合 | `/accounts/{account_id}/workers/scripts/frosty-mouse-eb91/deployments` | バージョンが複数なら配信割合も確認する |
| 特定バージョンの情報 | `/accounts/{account_id}/workers/scripts/frosty-mouse-eb91/versions/{full_version_id}` | コード本体・全アセットの一覧を得るAPIとは確認できない |
| 特定バージョンのコードと設定（新しいWorkers API） | `/accounts/{account_id}/workers/workers/frosty-mouse-eb91/versions/{version_id}?include=modules` | version_idは8文字以上のUUID接頭辞も仕様上利用可。返却IDを必ず照合。modulesはコード／ソースマップであり、全静的ファイルを含む保証はない |
| 現在のWorkerコードを取得 | `/accounts/{account_id}/workers/scripts/frosty-mouse-eb91` | 特定バージョンID指定の取得ではないため対象版との照合が必要 |
| 現在のコードの取得 | `/accounts/{account_id}/workers/scripts/frosty-mouse-eb91/content/v2` | 同じく現行コード用。全サイトアセットのZIPとはみなせない |
| 現在のBindings等の設定 | `/accounts/{account_id}/workers/scripts/frosty-mouse-eb91/settings` | 外部リソースのデータやSecretの復元物とは別 |

新しいWorkers APIのGet Worker Versionでは、assets.config（HTML処理、404処理、Worker優先経路等）とmodules取得の仕様を確認できた。
ただし、その公開仕様に全静的アセットのパス・内容を列挙して取得する機能は見つからなかった。
WorkersのアップロードAPIにあるmanifestはアップロードする側が渡す一覧であり、既存の全ファイルをダウンロードするAPIではない。
未文書化の管理画面内部APIを推測して呼び出すことはしない。

## 管理画面で安全に追加確認する方法

1. アップロード画面を閉じる。ファイル選択・ドロップはしない。
2. Workers & Pages → frosty-mouse-eb91 → Deploymentsを開く。
3. 現在版f7d5acf9の詳細を開き、完全ID、日時、配信割合を記録する。
4. その版にファイル／Assets一覧やDownload／ダウンロードがあるか確認する。存在を前提にしない。あれば読み取り・ダウンロードだけを行う。
5. コード編集画面を見る場合も保存・配置ボタンは押さない。コード一覧だけでは全アセット取得の証明にはならない。
6. アセット一覧が見えない場合はF12 → Networkを開き、版の詳細ページを再読み込みする。
7. Fetch/XHRを選び、f7d5acf9・version・asset等で該当リクエストを絞る。実際に発生したGETのResponseだけを確認する。リクエストの再送・編集・Consoleでのコード実行は不要。
8. Responseに全ファイルの一覧や総件数が含まれるかを確認する。ページ分割されていれば全ページが必要。設定しかなければ全アセット一覧とは扱わない。

HAR一式や「Copy as cURL」はCookie・Authorization等を含み得るので、そのまま共有しない。
共有するのは表示されたファイルパス・件数・完全なバージョンIDなど、必要な情報だけにする。
管理画面が一覧を返していなければ、ここまでの方法で完全なアセット一覧を取得できるとは言えない。
その場合はCloudflareサポートへ既存Worker・版を指定して、全アセットの一覧／エクスポートが可能か問い合わせる必要がある（こちらからの問い合わせ送信はしていない）。

## 完全バックアップと判定する条件

1. 現在配信中の正確なバージョンとコード・アセット設定を管理情報で照合する。
2. その版の全アセットパス一覧と総件数を取得する。公開リンクの巡回だけでは代替できない。
3. 全ファイルのバイト列を保存し、元の一覧・利用可能なチェックサムと照合する。公開レスポンスに注入・動的生成・転送があれば元データとの相違を区別する。
4. `_redirects`・`_headers`等の設定用ファイル、Workerモジュール、Bindingsと実行設定を保全する。外部ストレージが必要なら別途保全する。
5. ローカル復元で既存ページ・経路を検証する。

条件が揃えば、保全版を変更せず別コピーへ新しいpokerを統合し、poker以外のハッシュとWorker設定を維持した新フォルダを作れる。
現在は全アセット一覧とWorker側情報が欠けているため、このフォルダを安全な本番配布物として作成できる段階にはない。

## 公式資料

- https://developers.cloudflare.com/api/resources/workers/subresources/scripts/subresources/versions/methods/get/
- https://developers.cloudflare.com/api/resources/workers/subresources/beta/subresources/workers/subresources/versions/methods/get/
- https://developers.cloudflare.com/api/resources/workers/subresources/scripts/methods/get/
- https://developers.cloudflare.com/api/resources/workers/subresources/scripts/subresources/script_and_version_settings/methods/get/
- https://developers.cloudflare.com/workers/static-assets/direct-upload/
