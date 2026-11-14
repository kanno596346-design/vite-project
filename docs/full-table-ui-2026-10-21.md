# MIXTABLE Poker 6席版 — 2026-10-21 JST

無料のローカルBOT練習版。ネット対戦・入出金・換金は実装せず、公開操作も行わない。

## 復元と改修前の基準

バックアップ: `backups/before_full_table_ui_20261021_005936_JST/`

編集前のsrc、public、tests、scripts、docs、設定、package-lock、生成済みdist、ルートの既存バックアップファイルを保存した。
既存のbackupsとartifactsはそのまま残した。node_modulesはコピーせず、ロックファイルから`npm ci`で再現する。
復元する場合はサーバーを停止し、このバックアップの対応するソースと設定を戻す。今回追加したファイルの一覧は以下を参照。
元のheads-up版は`/?heads-up=1`で今も操作できる。

改修前: 自動テスト70/70、Edge本番ビルド検証24/24、`npm run build`成功。
最初のブラウザ実行は制限環境でCDPがタイムアウトしたが、ローカルブラウザ実行の権限で再実行すると全24件が成功した。

## 構成と追加機能

- `src/game.js`、`betting.js`、`variantGame.js`、役評価と既存`main.js`/`style.css`は維持。
- `src/boot.js`と`index.html`: 通常は6席画面、`?heads-up=1`は元の2席画面。
- `src/tableEngine.js`: UIに依存しない2〜6席の配牌・席順・ベット・ドロー・精算・次ハンド。
- `src/tableBot.js`: BOTの判断と交換カード選択。BOTの実行予約はUI側、判断と合法アクションの検証は別モジュール。
- `src/tableMain.js` / `table.css`: 楕円テーブル、6席、カード、ターン枠、任意の時間表示、状況別ボタン。
- `tests/table-engine.test.js`: 新しい複数人用の境界・回帰テスト。
- `scripts/table-browser-check.mjs`: 既存CDPランナーを利用した新画面の実操作。
- `package.json`: `test:browser`は新画面、`test:browser:legacy`は既存画面。
- `vite.config.js`: 実行時npm依存がない構成に合わせて依存自動探索を無効にし、backups/artifactsを監視対象から除外。

1人＋5 BOTが標準。Settingsで2〜6席を選択してRestart Matchを押すと人数を変更できる。
Next Handはスタックを維持し、残高0の席を除外してディーラーを次の有効席へ移す。
Restart Matchだけがスタックを各1000に戻す。ハンド中のNew Game・ゲーム切替は禁止。
人間がFoldしても残りのBOTは最後までプレイする。

履歴は完了した直近50ハンドをメモリ上で保持。プレイヤー、開始/終了Stack、Dealer、ゲーム、ステークス、
カード（自分・Showdown公開対象）、Board、Action、獲得額を記録。Foldした相手の伏せ札は画面・履歴へ公開しない。
リロードすると進行・履歴は消える。サーバー保存機能はまだない。

Settings: Animation、Sound、Auto Next Hand（5秒）、Four Color Deck、Card Size、Debug。
これらの表示設定はlocalStorageへ保存。履歴/設定ダイアログを開いている間は自動次ハンドを保留する。
時間表示で強制Foldはしない。効果音は操作時の短い音のみ。アニメーションはカード表示と状態の軽い遷移のみ。
アニメーションOFFでもすべての進行が動作する。

## 10ゲームの採用仕様

| ゲーム | 6席版の仕様 |
|---|---|
| Texas Hold'em | NL、SB5/BB10、Hole2、Board5、最善5枚 |
| 5 Card Omaha | PL、SB5/BB10、Hole5、必ずHole2＋Board3 |
| 5 Card Omaha Hi/Lo | PL、8-or-better LOW、LOWなしはHIGH全額 |
| 2-7 Triple Draw | FL10/20、SB5/BB10、3回ドロー、A-high、straight/flushは不利 |
| Razz | FL10/20、Ante1、Bring-in5、2裏1表→表→表→表→裏、A-to-5 |
| Razzdugi | Razz進行、RazzとBadugiで半分ずつ、Qualifierなし |
| Badugi | FL10/20、4枚、3回ドロー、異ランク・異Suit、A-low |
| 7 Card Stud | FL10/20、Ante1/Bring-in5、4thの公開ペア時は倍額Bet/Raiseを選べる |
| 7 Card Stud Hi-Lo | Stud進行、8-or-better LOW。4th公開ペアによる倍額オプションなし |
| Niu Niu | 5枚、1:1の基本Banker比較、ディーラーがBanker。特殊役・倍率なし |

2人時はDealer=SBでプリフロップ先手、以後はBB先手。3〜6人時はDealer左がSB、その左がBB、
プリフロップはBBの次、以後はDealer左から。BBにも未レイズ時のアクション機会を与える。
StudのBring-inは高いゲームで最小公開カード、Razz系で最大公開カード。強制アクション同順位はSuit。
4th以降は最良の公開ボードから。公開順は最初の2枚と7枚目が裏、3〜6枚目が表。

NL最小Bet10、直前フルレイズ幅を維持。PL上限は「現在最大Bet＋現在Pot＋Call分」のストリート総額。
FLは最初の2ベットラウンド10、後半20、1Bet＋3Raiseの上限（Heads-upも同じ練習卓ルール）。
Studは3rd/4th=10、5th以降20。Bring-inは10へComplete可能。
Stud高のみ4thの公開ペアで、未Betなら20、既存Betが10なら総額30（20のRaise）を選べる。
倍額選択後、そのストリートは20刻み。チップ不足時は手持ち分まで。
NL/PLのShort Raiseはフル幅に達するまで再Raise権を開かない。複数Short Raiseは累積差額で判定。
FLは半額以上のShort Raiseで再開し、Raise回数に数える。

精算: 各席の総投入額の段差ごとにMain/Side Potを作り、Fold席の投入額を含める。
そのPotへ届いた非Fold席だけが獲得可能。未コールの突出分は返却。
Hi/Loの奇数分はHIGH（RazzdugiはRazz）側。両側の勝者集合が同じなら全Potを一度で分配する。
同じPot内のTieの余りはDealer左から時計回りに配る（全ゲーム共通の明記した卓ルール）。
Niu NiuのBankerは各相手に同額を予約し、負けた相手へ1:1。Bankerが1チップずつ全員をカバーできない場合、
YOUを優先して支払可能人数だけ参加させ、他はそのハンドをSit out。YOUがBanker/不参加時はBOTが比較を開始する。

Drawではそのプレイヤーの今回の捨て札を除外して交換し、山札切れ時に蓄積した捨て札を再シャッフルする。
Stand pat〜全交換、All-in後のドローにも対応。最大6席Studは42枚で52枚以内に収まる。
Board/Studにバーンカードは使わない。これはローカル練習版の配牌仕様。

ルール確認資料（素材・コード・ブランドはコピーしていない）:

- [PokerStars: betting / side pots / reopening](https://www.pokerstars.com/help/articles/poker-rules-master/217425/)
- [PokerStars: Draw reshuffling](https://www.pokerstars.com/poker/games/draw/reshuffle/)
- [PokerStars: Stud](https://www.pokerstars.com/poker/games/stud/)

## テストの再現

```
npm test
npm run build
npm run test:browser -- --production
npm run test:browser:legacy -- --production
```

結果ファイル: `artifacts/full-table-unit-results.txt`、`artifacts/browser/table-results-production.json`、
`artifacts/browser/results-production.json`。新画面の開発サーバー検証は`artifacts/browser/table-results.json`。
スクリーンショットは`artifacts/browser/table-*.png`。
ブラウザランナーはテスト専用プロファイルを使い、そのブラウザ/サーバーだけを終了する。

新テストは10ゲーム各100ケース、2〜6人、通常/Short Stack、混合Actionと次ハンドを実行。
すべてのカードの一意性（山札/捨て札/Board/全手札を合わせ52枚）とチップ総数を検証する。
元の2-7 1,000ハンド、10ゲーム各150ケース、旧回帰テストも残して実行する。
サイドポットの既知配当、同点、Hi/Lo両側Tie、Odd Chip、All-in、全交換と捨て札再利用も個別に確認。

ブラウザはWindows Edgeで実クリック・タッチ/Spaceキー入力を使用。
画面サイズは1440×900、1280×720、1024×768、800×600、390×844、375×667、320×740、844×390。
PCの3サイズでは操作部まで1画面に収まることを検査し、全サイズで横幅/席/上部の重なりを検査する。
スマホ横向きはページを少し縦スクロールして操作する。スマホ実機の検証とは区別する。

## 作業中に検出して修正した問題

- Niu Niuの短いBankerで賭け上限が0になる → 支払可能人数に絞る。
- YOU破産＋短いBankerでSit-outしたBOTにTurnが回る → 有効なChallengerから選ぶ。
- 複数人Hi/Lo両側Tieで余りを二重に偏らせる → 同じ勝者集合なら全額を一度で割る。
- Studの4thで倍額Raiseを総額20に誤解する → 既存Bet＋20を選択する。
- FL半額Short Raiseで再開できない → 半額ルールを適用しCapにも数える。
- 通常Bet差額を途中からSide Potと表示 → All-inがある場合だけ途中のSide Potを表示。
- Showdown時にFoldしたBOTの伏せ札まで表示 → Fold札は隠す。
- 1280×720とスマホ横向きで最上部のカードが選択欄と重なる → Compact時の座標と余白を修正。
- サイドポットのあるゲームからNiu Niuへ変更すると前ハンドの表示データが残る → 開始時に破棄。

## 残る範囲と公開前

最終の単体/回帰テストは105/105成功（既存70＋新規35）。旧画面のEdge本番検証は24/24成功。
新画面のVite開発サーバー検証は25/25成功。8種類のViewportで横のはみ出し・最上部の席の重なりを検査した。
`npm run build`成功。元の主要9ファイルはバックアップとのSHA-256一致も確認した。
本番ビルドの新画面も25/25成功し、`artifacts/browser/table-results-production.json`に保存した。
3系統すべてでConsoleエラー・JavaScript例外は0件。

検証中の失敗（短いBanker、画面の重なりなど）は修正して再テストした。
ブラウザを3系統同時起動した際にCDPタイムアウトも発生したため、開発サーバー検証は単独で再実行して成功を確認した。

ローカルBOT版であり、対人オンライン機能は未実装。Deckと全手札はブラウザ内に存在するため、
隠した札を含む内部状態へ開発者ツールからアクセスできる。オンライン版はこの状態を送信してはいけない。
現状のシャッフルは既存のMath.random方式で、セキュアなサーバー乱数の保証はない。

次の対人対応は、サーバー権威の状態と乱数、非公開情報を除いた席別View、Action検証、Room/Join/Leave、
Seat管理、WebSocket、認証、再接続、切断時の猶予/自動Action、永続化、レート制限を別層に追加する。
既存EngineはUIから分離されているが、通信や永続化のインターフェースはまだ実装していない。

BOTは合法性と進行を優先した簡易戦略。高度な戦略・勝率保証なし。
MixedのゲームリストはEngineの配列で拡張可能。UIでゲームの組合せを自由編集する機能は未実装。
カード配布以外のチップ移動等の凝ったアニメーションも未実装。
Safari/macOS/iPhone、Android、Firefox、Windows Chromeの実機・音声・ズーム・長時間連続操作の確認が必要。
公開前はそれらの実機確認、ルール説明のレビュー、アクセシビリティ監査、運用・プライバシー文書の整備を行う。
今回外部アップロード・本番公開はしていない。
