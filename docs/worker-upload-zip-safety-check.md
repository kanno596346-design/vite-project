# Worker静的ファイル更新画面：ZIP安全性判定

2026-10-26。既存Worker名: `frosty-mouse-eb91`。現在のバージョン表示: `f7d5acf9`（ユーザー申告）。

## 判定

**現在の配布ZIPを「Upload static files to update your Worker」にそのまま投入しない。**
本番へのアップロード、バージョン作成、DNS・ドメインの変更は一切行っていない。

検査したZIPは次の2件。両方とも11ファイルすべてが現在のdistとハッシュ一致。

- `artifacts/mixtable-poker-pages.zip`
- `artifacts/mixtable-poker-pages_20261026_023200.zip`

内容は `_redirects` と `poker/` 以下10ファイル（HTML2、JS4、CSS2、SVG2）のみ。
ルートトップページ、他コンテンツ、既存Workerコード・設定・Bindingsのバックアップを含まない。
Workersの静的アセットはバージョンに関連するmanifestで管理される。変更ファイルだけのアップロードで既存の未指定パスが保持されると仮定しない。
ダッシュボードの今回の画面を認証済みで操作・検証できていないため、画面固有の保持動作も確認していない。

## 検索範囲と見つかったもの

プロジェクト内（依存パッケージとブラウザ一時プロファイルを除外）のZIP、index.html、Worker設定、配布設定を検索した。
親 `C:/Users/user/Downloads/MIXTABLE/` の直下と、さらに親のDownloads直下にある配布物・関連名フォルダ候補も確認した。PC全体を検索したものではない。
検索パス記録: `artifacts/site-backup-search-paths.txt`。

1. `C:/Users/user/Downloads/MIXTABLE.zip`
   - 346エントリ、依存パッケージ以外のファイル31件。
   - 古いPoker開発ソース・package.json・publicの画像等。ビルド済みサイト全体のdistやWorker設定を含まない。
   - サイト全体の本番バックアップとしては使用できない。展開・改変していない。
2. `backups/before_production_deploy_20261026_023007_JST/`
   - ローカルPokerプロジェクトの正常版。distもpoker部分のみ。
3. `backups/before_pages_poker_path_20261023_042407_JST/` などの既存バックアップ群
   - Poker開発プロジェクトの各段階の保存物。古いdist/index.htmlもPokerの入口であり、別の本番トップページとみなせない。
4. `backups/production_inventory_20261026_025823/public-snapshot/poker/`
   - 前回wwwの公開URLから取得した10ファイル。
   - Pokerの公開ファイルの控えであり、全サイトやWorkerを復元する完全バックアップではない。
5. `artifacts/mixtable-poker-pages.zip` と日時付きZIP
   - Poker部分のみの配布物。今回の判定対象。

現在のWorkerが公開している全ファイル・コード・設定を含むと証明できるバックアップ／完全配布物は、検索範囲には見つからなかった。

## 安全な更新に必要なもの

- `f7d5acf9`に対応する元の全体公開フォルダ／ZIPと、現在の全アセットの一覧。
- 既存Workerコードの有無、静的アセット設定、Bindings、ルーティング・リダイレクト・ヘッダー設定。
- 現行版の完全なバージョンIDと、ロールバック操作が利用できることの確認。現行版は削除しない。

元の全体データを無変更で保存し、作業用コピーのpoker部分だけを差し替える。
poker以外のファイルの保持をハッシュで検証し、既存のルート設定を上書きせず整合性を点検する。
Workerコード・設定の維持も確認し、非本番バージョンでトップ・他ページ・Pokerを検証してから本番更新可否を判断する。
元の全体データがない状態で公開URLを巡回して作ったファイル群を「完全な配布物」と称してアップロードしない。

## 次にユーザーがする操作

1. 今のアップロード画面ではファイルを選択・ドロップしない。
2. 「キャンセル／戻る」があれば押し、なければ画面を閉じて既存Workerの概要へ戻る。
3. 「デプロイメント」で現在の `f7d5acf9` の詳細を開く。
4. 完全なIDと日時を記録する。削除・Rollback・Deployは押さない。
5. 最初にこのWorkerへ手動アップロードした全体ZIP／フォルダを探す。
6. 見つかったらその場所を知らせる。元データがない場合は、Workerの「設定」と「コードを編集」等にどの項目があるかを確認する段階へ進む（保存・配置はしない）。

現時点でアップロードするファイルはない。安全性の条件が揃っていないため、ここで停止。

## 参照

- https://developers.cloudflare.com/workers/static-assets/direct-upload/
- https://developers.cloudflare.com/workers/static-assets/binding/
- https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/
