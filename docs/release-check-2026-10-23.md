# 公開前最終チェック — 2026-10-23 JST

## 対象と復元

対象は無料・ExperimentalのローカルBOT練習版。外部アップロードや本番公開は行っていない。
作業前バックアップは `backups/before_release_check_20261023_040212_JST/`。
ソース、設定、ロックファイル、public、テスト、scripts、docs、生成済みdistを保存。
既存のbackups・artifactsはそのまま保持し、node_modulesはpackage-lockから再現する。
変更前の既存テストは114/114成功。

## 変更ファイルと修正

| ファイル | 内容 |
|---|---|
| `src/tableEngine.js` | Stud初動とAnte All-in時のBring-in移動、短いBB時の通常Call額、UIへ有効な最大Betを返す |
| `src/tableMain.js` | Bring-in確認ボタン・説明、短いBBでもPotプリセットがエンジンのCall基準と一致 |
| `tests/release-rules.test.js` | 16件のルール・境界・既知配当テスト |
| `scripts/release-stress.mjs` | 再現可能な大量ハンドと各Action直後のチップ・カード不変条件検査 |
| `scripts/table-browser-check.mjs` | Bring-in/Complete、短いBB/Pot、全10ゲームのスマホ相当幅検証 |
| `scripts/browser-check.mjs` | スマホ全ゲーム専用レポート出力を追加 |
| この文書 | 結果、手動確認済み項目、未確認範囲、公開判断 |

Stud系は従来、Bring-in 5を強制投入して直後の席からActionを始め、最後にBring-in本人へ再度Actionを与えていた。
最初に本人がBring-inを確定するか10へCompleteし、その後時計回りに進むよう修正。
5は確保済みなので確認で再度5を払わせない。全員Callなら本人へ二重の未レイズオプションを与えず4thへ進む。
他席のComplete/Raiseには本人も通常どおり応答できる。
最低公開カード（Razz系は最高）の席がAnteだけでAll-inの場合、残高のある次席へ時計回りにBring-inを移す。

BBが10未満しか持たなくても、複数の残高ありプレイヤーがいるpreflopのCall基準を10に保つ。
追加Betは実際のチップから支払い、仮想チップをPotへ追加しない。
一人だけが残高ありで相手All-in分を既にカバーしている場合は、不要なBetを求めず次へ進む。
PLのPotボタンも同じ有効Call基準を参照する。例: SB5/BB3、UTG未投入の実Pot8ならRaise-to上限28。

既存の役評価、精算、元の2人対戦エンジン、Mixedの切替計画は変更していない。

## ルール照合

- [5 Card Omaha](https://www.pokerstars.com/poker/games/omaha/5-card/)、[5 Card Omaha Hi/Lo](https://www.pokerstars.com/poker/games/omaha/5-card-high-low/): Hole2＋Board3、LOWの8以下・5種類、独立したHIGH/LOWを確認。
- [Stud](https://www.pokerstars.com/poker/games/stud/): 2裏1表から3〜6枚目は公開、7枚目は裏。Bring-in、3rd/4thの小Bet、5th以降の大Bet、4th公開ペアのオプションを照合。
- [Razz](https://www.pokerstars.com/poker/games/razz/): A-low、Straight/Flush不問、Qualifierなしを確認。
- [Badugi](https://www.pokerstars.com/poker/games/badugi/): 異ランク・異Suitの最善部分集合、枚数優先の評価を確認。
- [2-7](https://www.pokerstars.com/poker/games/draw/2-7/): A-high、Straight/Flush不利、3回Drawを確認。
- [New Hampshire Mixed Games rules](https://www.compliance.lottery.nh.gov/sites/g/files/ehbemt686/files/inline-documents/agp-mixed-poker-v-2.pdf): Razzdugiの独立したRazz/Badugi判定を照合。
- [TDA rules](https://www.pokertda.com/view-poker-tda-rules/): Side Potの独立精算、NL/PLのフルRaise基準とFLの半額再開などを参照。

採用した練習卓仕様は維持: FLはHeads-upでも1Bet＋3Raise上限、TieのOdd ChipはDealer左から時計回り、
DealerはStud中も毎ハンド進める。Niu NiuはA=1、絵札10、最大カード/Suit比較の基本1:1で、特殊役/倍率なし。
これらは全ポーカールーム共通の唯一の仕様とは扱わない。TDAトーナメント完全準拠を標榜しない。
6席上限のStudは42枚以内。バーンカードなし。Drawは自分の今回の捨て札を除外して再利用する現行卓仕様を維持。

## 自動テスト

`npm test`: **130件成功、失敗0件、skip 0件**（従来114＋今回16）。
既存の2-7 1,000ハンド、全10ゲーム回帰、Mixed一周、設定間隔1/2/4/6、次ハンド・破産・奇数配当等を含む。
新規テストは修正前13件が失敗して問題を再現し、修正後は16件すべて成功した。

追加の既知ハンド:

- Stud/8: Pot186からHighのFlushへ93、別プレイヤーの8-or-better Lowへ93。二重配当なし。
- Razzdugi: Razz wheelと、別プレイヤーの4枚Badugiに各93。評価は独立。
- Omaha: Royal FlushのBoardをそのまま使えず、HoleだけのFlushも作れない。LOWも必ず2＋3。

## ランダムハンド

再現Seed `0x23a10b4f`。全10ゲーム各2,000ケース、2〜6席、1〜12チップを含むShort Stack、Dealer変更、
合法な範囲のランダムなRaise-to/All-in、Fold、Call、Check、Draw、BOTの実際の判断を混合。
残高が許せば次ハンドも実行し、一部ではMixed切替を行う。

| ゲーム | 初期ハンド | 次ハンド | 合計 | 結果 |
|---|---:|---:|---:|---|
| Texas Hold'em | 2000 | 1697 | 3697 | 成功 |
| 5 Card Omaha | 2000 | 1782 | 3782 | 成功 |
| 5 Card Omaha Hi/Lo | 2000 | 1876 | 3876 | 成功 |
| 2-7 Triple Draw | 2000 | 1809 | 3809 | 成功 |
| Razz | 2000 | 1815 | 3815 | 成功 |
| Razzdugi | 2000 | 1908 | 3908 | 成功 |
| Badugi | 2000 | 1794 | 3794 | 成功 |
| 7 Card Stud | 2000 | 1803 | 3803 | 成功 |
| Stud Hi-Lo | 2000 | 1873 | 3873 | 成功 |
| Niu Niu | 2000 | 1970 | 3970 | 成功 |
| **合計** | **20000** | **18327** | **38327** | **失敗0** |

各Action直後に整数かつ非負のStack/Bet/Contribution/Payout/Pot、Stack＋Pot総数、
全手札＋Board＋山札＋捨て札が52枚で一意かつ有効なカードであることを検査。
600Actionの停止ガード、終了後Pot0、配当合計＝清算Pot、終了後再操作が状態を変えないことも検査。
BOTが不正Actionを返すケース、停止、NaN、undefinedカード、負Pot、チップ消失・増殖、重複カード、二重配当は検出なし。
これは無限に存在する全入力の数学的証明ではない。

結果: `artifacts/release-check-unit-results.txt`、`artifacts/release-stress-results.json`。

## ブラウザ

Windows Edgeの本番ビルドを実クリック、タッチ入力、キー入力で操作。
全10ゲーム、Raise/Fold/Restart、0〜5枚交換、BOT、Showdown、精算、次ハンド、Mixed一周、
Hand #8→#9、ON/OFF、Auto Next Hand、History、Settingsを検証。
追加したBring-in確定/Completeと短いBB/PL Potボタンの実操作も成功。

本番新画面は30/30成功、従来2人対戦は24/24成功。両方ともJS例外・Consoleエラー0。
Viewport: 1440×900、1280×720、1024×768、800×600、390×844、375×667、320×740、844×390。
追加の390×844全10ゲーム検証も **11/11成功**（各ゲーム10件＋Console検査1件）、例外・Consoleエラー0。
カードの横はみ出し、操作、Showdown、History/SettingsのダイアログがViewport内に収まることを確認。
`artifacts/browser/table-mobile-results-production.json`に保存。

ブラウザ検証後、最後に`npm run build`を再実行し **成功**。ビルド済みアプリのファイル名/内容はブラウザ検証時と一致。
ログは`artifacts/release-build-results.txt`。

再現:

```
npm test
$env:MIXTABLE_STRESS_HANDS='2000'; node scripts/release-stress.mjs
npm run build
npm run test:browser -- --production
npm run test:browser:legacy -- --production
npm run test:browser -- --production --mobile-all
```

## 人間が確認済みの範囲（ユーザー報告）

今回: Badugiの1ハンドShowdown、Razzdugiの3rd〜7thと両側分配、Studの3rd〜7th/勝者/役/配当、
Stud Hi-Loの3rd〜7thとPot186のHigh93/Low93、Niu Niuの5枚/Deal & Compare/役/Banker比較/精算/HAND COMPLETE。
過去: Hold'em、5 Card Omaha、Omaha Hi/Lo、2-7 Triple Draw。
今回、担当エージェントが実機を手動操作したとの意味ではない。

## 未確認範囲と公開判断

Safari/macOS/iPhone、Android実機、Firefox/Chromeでの今回版の実機操作、物理端末の音声、
支援技術、長時間バックグラウンド復帰、配信先HTTPS・サブパス・キャッシュ設定は未確認。
スマホ検証はEdgeのViewport/タッチエミュレーションであり、端末実機の代替とはしない。

現行はローカルBOT版で、リロードをまたぐHand/History保存はない。乱数はMath.randomであり、
Deck/相手Hole Cardsもブラウザ内部にある。対人対戦向けのサーバー権威・秘密情報分離・認証・再接続等は未実装。
公開対象は無料BOT練習版に限定し、リアルマネーや対人対戦用として扱わない。
本番公開そのものは今回行っていない。

判定: 検証した範囲に停止・誤精算など公開を止める重大な不具合は残っていない。
**無料・ローカルBOT・Experimental版の公開候補として可**。
正式トーナメントルールへの完全準拠や、対人オンライン対戦・リアルマネー版としての公開可否を意味しない。
実際の配信先での起動/HTTPS/パス設定と、Safari・スマホ実機等の互換性確認は公開前の残タスク。
