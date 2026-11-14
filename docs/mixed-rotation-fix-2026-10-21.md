# Mixed game切替修正（2026-10-21 JST）

バックアップ: `backups/before_mixed_rotation_fix_20261021_045756_JST/`

変更前のソース・設定・テスト・本番ビルドを保存。node_modules、過去のbackups、ブラウザ一時プロファイルは複製せず元の場所に維持。
変更前の自動テスト105件が成功していることを確認した。

## 原因

画面下のNEXTはローテーション配列の「次の種目」を常に表示していた。
一方、開始処理は`rotationHands >= handsPerGame`の場合だけ切り替えていた。
したがって切替間隔が6ハンドの場合、Omahaの2ハンド目でもNEXTに2-7と表示され、実際の次ハンドはOmahaだった。
従来のブラウザテストは切替間隔を1へ変更していたため、この食い違いを検出できなかった。

関連して、切替間隔の設定値はNext Handを押したときに初めて読み込まれていた。
設定の変更直後には、表示側が古い間隔、開始側が新しい間隔を参照する可能性もあった。

## 修正

- `src/tableEngine.js`: `getNextHandPlan`で直後のハンドの種目・切替有無・正規化した間隔を一元的に決定。
  NEXT表示も配牌処理もこの関数を使用する。計画を読むだけでは状態を変更しない。
- Mixed中はブロック途中のゲームを維持し、境界でのみローテーションへ進む。
  前ゲームのセレクター値が渡されてもMixedの計画を上書きしない。
- `src/tableMain.js`: `NEXT: 種目名`は直後に実際に開始する種目を表示。
  ブロック途中なら同じ種目、境界なら次の種目。Mixed中の手動種目選択は初回を除いて無効にする。
  OFFにすれば通常どおり現在のゲームを継続し、明示的な手動選択も利用できる。
- 間隔変更を確定した時点で状態・NEXTを更新。Next Handだけが別途設定を読み直す経路を削除。
- Restart MatchでもMixedのON/OFFと設定間隔を引き継ぎ、ブロックのカウントは新しいMatchとして開始。
- 配牌、ベット方式、各Street、役評価と精算の実装は変更していない。
  決定した`gameType`で既存のハンド開始処理を実行し、手札・Board・評価・Bet等を通常どおり初期化する。
  スタックと連番を保持し、Dealerは次の有効席へ1つ進める。

デフォルト6ハンド設定でHold'emから始めた場合、Hand #1〜6がHold'em、#7〜12がOmaha、#13から2-7。
この場合のHand #8終了後のNEXTはOmahaになる。4ハンド設定なら#5〜8がOmaha、#9から2-7になり、
この境界を実際のブラウザ操作でテストする。ハンド番号だけで切替を特例処理する実装にはしていない。

## テスト

`tests/mixed-rotation.test.js`に9件追加:

- 1・2・4・6ハンド設定ごとの標準ローテーション一周＋先頭への復帰。
- Omaha Hand #8終了時の境界前／境界上の両ケースとHand #9の一致。
- OFFでの同一種目継続とON再開。
- 切替間隔の変更、古いセレクター値、空・不正・1種目だけのローテーション。
- 全10ゲームを指定したローテーションで配牌枚数・ベット方式・Street・評価の切替。
- チップ総数・個別Stack・Dealer・Hand連番、破産席の除外、実行中の開始拒否。

`scripts/table-browser-check.mjs`に3件追加:

- 実操作で4ハンド設定のHand #1〜8をプレイし、Omaha終了→NEXT: 2-7→クリック→Hand #9の2-7開始。
  5枚配牌、FL、Boardなし、3回Draw〜Showdown、Lowballの評価値を確認。
- 2ハンド設定でHold'em→Omaha→2-7→Razz→Badugi→Stud→Hold'emを一周し、
  各回のNEXTと実際の開始、配牌・ベット方式・Stack・Dealerを比較。OFF/ONも確認。
- Auto Next HandでもNEXTどおり切り替わり、Restart後も設定間隔を維持。

実行コマンド:

```
npm test
npm run build
npm run test:browser -- --production
npm run test:browser:legacy -- --production
```

自動テスト結果: `artifacts/mixed-fix-unit-results.txt`。
ブラウザ結果: `artifacts/browser/table-results-production.json` / `results-production.json`。
再現画面: `artifacts/browser/mixed-omaha-hand8-next-2-7.png` / `mixed-2-7-hand9-start.png`。

## 最終結果

- 自動テスト: **114/114成功**（既存105＋追加9）。既存の2-7 1,000ハンド、全10ゲーム回帰も成功。
- 新画面のEdge本番ブラウザ検証: **28/28成功**（追加した3件を含む）。
- 旧2人対戦のEdge本番ブラウザ回帰: **24/24成功**。
- どちらもJavaScript例外・Consoleエラー **0件**。
- `npm run build`: **成功**。
- Hand #8→#9、標準ローテーション一周、ON/OFF、自動次ハンドとRestartの設定維持が成功。
- 既存の8種Viewport検証も成功。今回の修正についてSafari/スマホ実機での追加確認は未実施。

検証範囲で未解決のMixed切替不具合はない。実際の対人オンライン機能や、ブラウザ再読み込みをまたぐハンド保存は今回の対象外。
