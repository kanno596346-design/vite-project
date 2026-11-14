# 本番反映の準備・検証（2026-10-26）

## 実行状況

- 対象URL: https://mixtable.io/poker/
- 作業前バックアップ: `backups/before_production_deploy_20261026_023007_JST/`
- ゲームコード・Vite設定・DNS・Cloudflare設定は変更していない。
- `npm test`: 135件成功、失敗0。結果: `artifacts/deploy-unit-results.txt`。
- `npm run build`: 成功。
- `npm run verify:pages`: 成功。11ファイル、/poker の転送・再読み込み・アセット・404をローカルで検証。
- 旧画面の本番ブラウザテスト: 25/25成功、Console/JavaScriptエラー0。
- 新画面の本番ブラウザテスト: 32/32成功、Console/JavaScriptエラー0。10ゲーム、Mixed一周・ON/OFF・自動次ハンド、配当、短いスタック、8画面幅を検証。結果: `artifacts/browser/table-results-production.json`。
- 配布用ZIP: `artifacts/mixtable-poker-pages_20261026_023200.zip`。
- ZIP内は `_redirects` と `poker/`。全11ファイルのSHA-256がdistと一致、パス区切りも検証済み。
- ZIP SHA-256: `0F1A9D39BD486BA6334CB6F42B8D3AC45CA6330CC3AF1A2856092A9AA3991DCF`。

## デプロイ未実行の理由

既存Pagesプロジェクト名、Git公開元、Wrangler設定・CLI・認証済みセッションは本プロジェクトから確認できなかった。
一般的なWrangler設定ディレクトリと関連環境変数名も確認したが該当なし。
既存の公開手順書は汎用的な準備手順で、実際の公開先を指定するものではない。
外部接続を許可した読み取り専用HTTPS取得でも `mixtable.io` のDNS名前解決が失敗した。
これは本番サイトが停止していると断定する証拠ではないが、この環境から本番を検証できていない。

Pagesへのアップロードはサイト全体の更新になる。今回のdistは/poker部分のみであり、既存のトップページ・他コンテンツ・Functions・リダイレクトを含んでいるとは確認できない。
そのため公開先を推測してアップロードしていない。新規プロジェクト作成・ドメイン/DNS変更も行っていない。

## 再開に必要な確認

1. Cloudflareダッシュボードにログインし、対象アカウントの「Workers & Pages」を開く。
2. 既存プロジェクトの「Custom domains」でmixtable.ioに対応するプロジェクトを確認する。追加・編集はしない。
3. そのプロジェクトの「Deployments」と「Settings」で、既存公開方法（Git連携かDirect Uploadか）、プロジェクト名、公開元を確認する。
4. Git連携なら既存リポジトリと本番ブランチ、Direct Uploadならサイト全体の公開元フォルダを確認する。
5. 既存サイト全体を保護した成果物と認証済み公開経路が用意できてから反映し、実URLで再検証する。

今回のZIP単体で既存サイト全体を置き換えないこと。
