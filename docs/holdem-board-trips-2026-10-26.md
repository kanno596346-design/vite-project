# Hold'em ボード T♣ T♠ T♥ 2♥ 7♦ の点検

## 確認できる範囲

依頼文にボードとPot60はあるが、実際のHand #22のスクリーンショット本体、各席のHole Cards、Fold状態、各席の投入額は添付されていない。
参照可能な添付フォルダ・既存のブラウザ検証画像にも当該ハンドの記録はない。
したがって、実際の各席のホールカード／表示／勝者／配当の一致は未確定。
以下の6席は**再現テスト用に作った手札であり、実際のHand #22の記録ではない**。

## 実装点検

- `handEvaluator.js`: 7枚から全21通りの5枚を評価。4＋1はFour of a Kind、3＋2はFull House。
- `compareEvaluations`: Categoryを優先し、Full House同士は3枚側、その後2枚側で比較。
- `tableEngine.js`: 非Fold席だけを各Potの候補とし、最良評価へ配当。
- `tableMain.js`: 各席の同じevaluation.nameを表示し、配当額からWinnerを強調する。

このボードだけではFull Houseにはならない。残り1枚のT♦があればQuads。
T♦がなくてもPocket Pair、またはHoleに2/7があればFull House。
それ以外はTのThree of a Kindと最良の2枚のKicker。
T♦が未Foldの席にあり、全席同額投入でSide Potがない場合、その席が単独でPot60を得る。
T♦の席がFoldしていれば勝者候補から除外。Side Potがあればそれぞれ独立判定。

## 自動検証

`tests/holdem-board-trips.test.js`に5件追加。

1. 残り47枚からの全1,081通りのHole Cardsを、ボード専用の独立したランク個数判定と比較。
   Three of a Kind720通り、Full House315通り、Four of a Kind46通り。
   役名に対応するCategory/Kickerだけでなく、実際に選んだ5枚のランク・一意性・元カードへの所属も検査。
2. 以下の6席で役とPot60精算を検査。
3. Quads席のFold時はAAのFull Houseへ60。
4. 2席のAA Full Houseが同点なら30ずつ。
5. Holeが7と2のときの77優先、Pocket Pair、QuadsのKickerを検査。

### 再現用6席（実ハンドのデータではない）

| 席 | Hole Cards | 正しい最良5枚のランク | ブラウザに表示された役名 | Winner | 配当 |
|---|---|---|---|---|---:|
| YOU | A♠ K♣ | T T T A K | Three of a Kind | — | 0 |
| BOT 1 | 7♣ 7♥ | T T T 7 7 | Full House | — | 0 |
| BOT 2 | 2♠ 2♦ | T T T 2 2 | Full House | — | 0 |
| BOT 3 | Q♣ Q♦ | T T T Q Q | Full House | — | 0 |
| BOT 4 | T♦ A♥ | T T T T A | Four of a Kind | WINNER | 60 |
| BOT 5 | A♦ A♣ | T T T A A | Full House | — | 0 |

各席1000から10ずつ投入したテスト。精算後はBOT 4のみ1050、他席990、未精算Pot0、配当合計60、総チップ6000。
履歴・Hole Cardsの表示・役名・Winnerクラス・Stackの実DOMも検査。

## 結果と変更

既存を含む全10ゲームの単体/回帰テスト135件成功、失敗0。
本番ブラウザの対象ケース検証3/3成功（/poker直接表示、今回の6席再現、Console検査）、JS/Consoleエラー0。
`npm run build`と`npm run verify:pages`成功。
役評価・精算・UIの実装に不具合は検出されず、ゲームコードは変更していない。
それらのファイルは作業前バックアップとのハッシュ一致も確認した。

追加/変更ファイル: 上記テスト、`scripts/table-browser-check.mjs`、`scripts/browser-check.mjs`、この文書。
バックアップ: `backups/before_board_trips_check_20261026_015606_JST/`。
結果: `artifacts/board-trips-unit-results.txt`、`artifacts/browser/table-board-trips-results-production.json`。
画像: `artifacts/browser/holdem-ttt27-synthetic-hand22.png`。

再現コマンド:

```
npm test
npm run build
npm run test:browser -- --production --board-trips-only
```

実ハンドの最終照合には、Hole Cardsと表示名・投入額が分かるスクリーンショットまたはHistoryが必要。
