# 公開前の最終回帰検証（2026-10-28）

## 保全

作業前バックアップ: `backups/before_final_regression_20261028_024836_JST/`。
既存バックアップと配布物は削除していない。CloudflareへのUpload/Deploy、Rollback、DNS/ドメイン設定変更、外部サービスへのデータ送信は実行していない。
ブラウザ検証の接続先はローカルproduction preview。

作業後にソース42件、public2件、cloudflare-upload-ready11件を作業前バックアップとSHA-256で照合し、全件一致。
distは再ビルドしたが11件すべて作業前と同一ハッシュ。

## 追加したもの

`tests/final-release-regression.test.js`: 28件。

- No Niu、Niu 1〜9、Niu Niuの全11カテゴリーと役名。
- 同じカテゴリーで最高ランク、次にスートを比較。完全同値の評価比較も確認。正規の重複なし52枚では別プレイヤーが最高の同一物理カードを共有できないため、最高ランクまで同じでもスートで決着する。
- 3人NiuでBankerが全勝・全敗・1勝1敗、1:1精算、Banker資金による賭け額上限、全員の増減とチップ保存、52枚保持、二重精算拒否。
- 不正額・小数・資金上限超過の賭けを状態変更なしで拒否。
- Omaha Hi-Lo、Stud Hi-LoそれぞれでHigh/Low別勝者、同一勝者の独占、Lowなし、両側同点、奇数Potと端数を確認。
- 両ゲームの実際の評価処理で8-highのLowが成立し9-highは不成立。
- 手動確認報告に対応するStud Hi-Lo Pot216のHigh+108 / Low+108精算。

ゲーム実装の不具合は今回の検証では見つからず、実装変更はしていない。

## 実行結果

- `npm test`: 163/163成功、失敗0、skip0。
- `npm run build`: 成功。
- `npm run verify:pages`: 成功。11ファイル、/pokerの転送・直接表示・再読み込み・query保持・全静的アセット・404を確認。ソースやバックアップ等の混入なし。
- 新画面productionブラウザ: 32/32成功。
- 旧画面productionブラウザ: 25/25成功。
- 新画面productionモバイル幅全10ゲーム: 13/13成功。
- ブラウザ計70/70、Console/JavaScriptエラー0。
- `node scripts/release-stress.mjs`（各ゲーム1000初期ハンド＋次ハンド）: 計19,103ハンド成功、失敗0。

|ゲーム|ランダム検証ハンド|単体・ブラウザ・精算回帰|
|---|---:|---|
|Texas Hold'em|1853|成功|
|5 Card Omaha|1891|成功|
|5 Card Omaha Hi/Lo|1926|成功|
|2-7 Triple Draw|1890|成功|
|Razz|1895|成功|
|Razzdugi|1951|成功|
|Badugi|1891|成功|
|7 Card Stud|1896|成功|
|7 Card Stud Hi-Lo|1934|成功|
|Niu Niu|1976|成功|

ランダム検証では合法操作の受付、進行上限、非負整数チップ、総チップ保存、52枚の完全性・重複なし、精算後Pot0・二重精算拒否・次ハンドの残高引継ぎを検査。
既存テストには各ゲーム固有の開始、配牌、Street、BOT、Draw、Fold、短いCall/Raise、All-in、Restart、Mixed、評価、Side Pot等が含まれる。
NiuはBanker対戦でありCheck/Raise/Fold/Drawは非適用。現実装は1:1・特殊倍率なしの既存ルールを維持。

## 手動確認情報と限界

ユーザーによる公開サイトの手動完走確認: 2-7、Razzdugi、Badugi、Stud、Stud Hi-Lo、Niu。
Stud Hi-LoのHigh108/Low108、NiuのBanker比較・5枚・役名・勝敗・HAND COMPLETEも報告済み。
今回こちらから公開サイトを新しく検証したものではない。

残る実機確認: iOS Safari/Androidの実タッチ・ズーム・ブラウザバー・低速通信・キャッシュ・実端末の可読性。今回のモバイル検証はデスクトップEdge上の画面幅エミュレーション。

ゲーム配布物のローカル検証はGO。
ただし既存Workerの全アセット・設定保持と復旧手段は未確定。cloudflare-upload-readyはPoker部分のみなので、既存Workerへそのまま投入する安全性は依然未確認。本番更新操作はNO-GO（保全・復旧経路を確定するまで）。

Cloudflare用フォルダ: `C:/Users/user/Downloads/MIXTABLE/MIXTABLE/cloudflare-upload-ready`（変更なし）。

## 結果ファイル

- `artifacts/final-regression-unit-results.txt`
- `artifacts/pages-package-check.json`
- `artifacts/release-stress-results.json`
- `artifacts/browser/table-results-production.json`
- `artifacts/browser/results-production.json`
- `artifacts/browser/table-mobile-results-production.json`
