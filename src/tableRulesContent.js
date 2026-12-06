import { GAME_RULES } from './gameRules.js';

const localized = {
  "en": {
    "heading": "Table rules",
    "close": "Close rules",
    "language": "Rules language",
    "labels": [
      "Basic rules",
      "How a hand plays",
      "Hand strength",
      "Winning and payouts",
      "Card example"
    ],
    "high": "Strongest to weakest: straight flush (including royal flush), four of a kind, full house, flush, straight, three of a kind, two pair, one pair, high card.",
    "community": "Post blinds of 5 and 10. Bet before the flop, then after the flop (3 shared cards), turn (1) and river (1). Remaining players show their hands.",
    "draw": "Post blinds of 5 and 10, then bet before the first draw. Choose cards to exchange, or stand pat. There are three draws, with a betting round after each. Fixed Limit bets are 10 in the first two betting rounds and 20 in the last two, with up to three raises after an opening bet.",
    "stud": "Everyone posts an ante of 1. Start with two hidden cards and one face-up card. The bring-in is 5. Fourth through sixth street each add one face-up card, then seventh adds one hidden card. Bet on each street and show at the end. Fixed Limit bets are 10 on third and fourth and 20 from fifth, with up to three raises after an opening bet.",
    "highPot": "The strongest eligible hand wins each pot. Identical winning hands split it. If everyone else folds, the remaining player takes the pot.",
    "lowPot": "The best eligible low wins each pot. Tied lows split it. If everyone else folds, the remaining player takes the pot.",
    "split": "Each pot splits between best high and qualifying low. Without a qualifying low, high takes all. The same player can win both halves. When the halves are paid separately, an odd chip from halving goes to high. {sharedWinners}",
    "sharedWinners": "If exactly the same players win both halves, MIXTABLE divides the whole pot among them in one step. For example, if two players tie for first on both sides of a 10-chip pot, each gets 5. Paying two 5-chip halves separately could give the same player both extra chips (6 to 4).",
    "studOdd": "This is a MIXTABLE house rule. Poker TDA tournament rules use the highest card by suit in the winning five-card hand to award the extra chip in Stud, Razz and Stud/8 ties.",
    "side": "Side pots are awarded only to players eligible for them. If splitting a tied award leaves extra chips, they go to tied winners in clockwise order starting after the dealer.",
    "legacy": "Open original heads-up practice table",
    "games": {
      "holdem": [
        "Make the strongest five-card high hand.",
        "Use any five cards from your two private cards and five shared cards. This table is No Limit, up to your available stack.",
        "community",
        "high",
        "highPot",
        "Your A♠ K♠ plus the board Q♠ J♠ 10♠ 2♦ 3♣ makes a royal flush."
      ],
      "5card-omaha": [
        "Make the strongest five-card high hand using exactly two private cards.",
        "You receive five private cards. Use exactly two of those and exactly three of the shared cards. Pot Limit caps the raise at the pot size after calling.",
        "community",
        "high",
        "highPot",
        "With A♠ K♦ 9♣ 8♦ 7♣ and board Q♠ J♠ 10♠ 3♦ 2♥, you cannot make a flush with just one spade in your hand."
      ],
      "5card-omaha-hi-lo": [
        "Aim to win the high half, the low half, or both.",
        "Use exactly two of your five private cards and three shared cards for each side. High and low can use different combinations. Pot Limit caps the raise at the pot size after calling.",
        "community",
        "{high} Low requires five different ranks, all 8 or below. Aces are low and straights and flushes do not count against low. Compare from the highest card down.",
        "split",
        "A♠ 2♦ from your hand and 3♣ 4♥ 5♠ from the board make a 5-high low and also a straight for high."
      ],
      "2-7-triple-draw": [
        "Make the lowest five-card hand without making a pair, straight or flush.",
        "You get five private cards. Select any number to exchange on each draw. All five final cards count.",
        "draw",
        "Aces are high. Among unpaired hands without a straight or flush, compare from the highest card down and prefer the lower card at the first difference. A straight or flush counts against you.",
        "lowPot",
        "7♣ 5♦ 4♥ 3♠ 2♣ is the best possible hand. 7-6-5-4-3 is a straight and loses to it."
      ],
      "razz": [
        "Make the lowest five-card hand from your seven cards.",
        "Pick your best five private and face-up cards after all seven are dealt. There are no shared cards and no minimum low qualification. The highest exposed card starts with the bring-in.",
        "stud",
        "Aces are low. Straights and flushes are ignored. An unpaired hand beats a paired hand. Compare low hands from their highest card down.",
        "lowPot",
        "From A♠ 2♥ 3♦ 4♣ 5♥ K♠ K♦, use A-2-3-4-5. The straight does not hurt your 5-high low."
      ],
      "razzdugi": [
        "Try to win both the Razz and Badugi halves from seven cards.",
        "Build a five-card Razz low and, separately, a Badugi of up to four cards. The two hands can reuse cards. The highest exposed card starts with the bring-in.",
        "stud",
        "Razz uses ace-to-five low and ignores straights and flushes. Badugi first counts cards with distinct ranks and suits, then favors the lower cards from highest down. Aces are low on both sides.",
        "Each pot splits into a Razz half and a Badugi half without a qualifier. A player can win both. When the halves are paid separately, the Razz side receives any odd chip from halving. {sharedWinners}",
        "A♠ 2♥ 3♦ 4♣ 5♥ K♠ K♦ gives a 5-high Razz low and a four-card A-2-3-4 Badugi."
      ],
      "badugi": [
        "Make a low hand with as many different ranks and suits as possible.",
        "You get four private cards. A Badugi uses up to four cards, without repeating a rank or suit.",
        "draw",
        "Four valid cards beat three, three beat two, and two beat one. Among hands with equal card counts, compare from highest down. Aces are low.",
        "lowPot",
        "A♠ 2♥ 3♦ 4♣ is a four-card Badugi. It beats A♥ 2♦ 3♣ 4♥, which can only use three cards because two cards share hearts."
      ],
      "stud": [
        "Make the strongest five-card high hand from your seven cards.",
        "There are no shared cards. Use any five of your seven private and exposed cards. The lowest first exposed card starts with the bring-in.",
        "{stud} In this game an exposed pair on fourth street also makes a 20-chip opening bet available.",
        "high",
        "highPot",
        "A♠ A♥ A♦ K♣ K♦ 6♠ 3♥ makes aces full of kings, using the three aces and two kings."
      ],
      "stud-hi-lo": [
        "Aim to win the high half, the low half, or both from seven cards.",
        "Use any five of your own seven cards for each side. High and low need not use the same five. The lowest first exposed card starts with the bring-in.",
        "stud",
        "{high} Low requires five different ranks of 8 or below. Aces are low and straights and flushes are ignored for low. Compare from highest down.",
        "split",
        "A♠ 2♥ 3♦ 4♣ 5♥ K♠ K♦ makes a 5-high low. A-2-3-4-5 also makes a straight for high."
      ],
      "niu-niu": [
        "Beat the banker in an individual five-card comparison.",
        "Choose a practice-chip wager before the deal. The dealer is the banker and compares against each covered challenger separately. A short banker covers only challengers it can afford.",
        "Choose the stake, select Deal & Compare, receive five cards, then compare immediately.",
        "A counts 1, J/Q/K count 10. Find three cards whose points sum to a multiple of 10. The other two cards give Niu 1–9 by the last digit; zero gives Niu Niu, the strongest. Without a valid three-card group, the result is No Niu.",
        "Higher Niu wins. If equal, compare the highest card (ace low), then its suit: ♠ > ♥ > ♣ > ♦. An exact comparison tie goes to the banker. Payout is 1:1 net, with no special hands or multipliers.",
        "A♠ 3♥ 6♦ sum to 10. K♣ 8♠ sum to 18, so the hand is Niu 8. With a 10-chip wager, winning returns 20 chips including the stake."
      ]
    }
  },
  "ja": {
    "heading": "テーブルルール",
    "close": "ルールを閉じる",
    "language": "ルールの言語",
    "labels": [
      "基本ルール",
      "ハンドの進み方",
      "役の強さ",
      "勝利条件と配当",
      "カードの例"
    ],
    "high": "強い順に、ストレートフラッシュ（ロイヤルフラッシュを含む）、フォーカード、フルハウス、フラッシュ、ストレート、スリーカード、ツーペア、ワンペア、ハイカード。",
    "community": "ブラインド5・10を支払い、配牌直後にベットします。フロップで共有カード3枚、ターン・リバーで各1枚を公開し、そのたびにベット。残ったプレイヤーが手札を公開します。",
    "draw": "ブラインド5・10のあと、最初の交換前にベットします。交換するカードを選び、交換しないときはStand patを選びます。交換は3回で、毎回ベットがあります。固定リミットは最初の2ラウンドが10、残り2ラウンドが20。最初のベット後、レイズは3回までです。",
    "stud": "全員がアンティ1を支払い、伏せ札2枚と公開札1枚で開始します。ブリングインは5。第4～第6ストリートは公開札、第7ストリートは伏せ札を各1枚追加し、各ストリートでベットします。固定リミットは第3・第4が10、第5以降が20。最初のベット後、レイズは3回までです。",
    "highPot": "各ポットは参加資格のある最も強い役が獲得します。同じ強さなら分配し、ほかの全員がフォールドした場合は最後の1人が獲得します。",
    "lowPot": "各ポットは参加資格のある最も強いローが獲得します。同じ強さなら分配し、ほかの全員がフォールドした場合は最後の1人が獲得します。",
    "split": "各ポットをハイと条件を満たすローで半分ずつ分けます。成立するローがなければハイが全額を獲得します。同じ人が両方を取ることもでき、ハイとローを別々に配る場合、半分に割った端数はハイに渡ります。{sharedWinners}",
    "sharedWinners": "両方の勝者がまったく同じ顔ぶれなら、MIXTABLEではポット全額を一度に分けます。たとえば10チップのポットで同じ2人が両方で同点1位なら、5チップずつです。5チップずつ別々に配る方式では、同じ人が両方の端数を受け取り、6対4になる場合があります。",
    "studOdd": "これはMIXTABLEのテーブルルールです。Poker TDAの大会規則では、スタッド、ラズ、スタッド/8で同点の場合、勝ち役の5枚のうちスートも含めて最も高いカードを持つ人が端数を受け取ります。",
    "side": "サイドポットはそのポットへの参加資格がある人だけが獲得できます。同点で分けきれないチップは、ディーラーの次の席から時計回りに同点の勝者へ配ります。",
    "legacy": "従来の1対1練習テーブルを開く",
    "games": {
      "holdem": [
        "最も強い5枚のハイハンドを作ります。",
        "手札2枚と共有カード5枚から自由に5枚を選びます。ノーリミットで、手持ちチップまでベットできます。",
        "community",
        "high",
        "highPot",
        "手札 A♠ K♠、ボード Q♠ J♠ 10♠ 2♦ 3♣ なら、スペードのロイヤルフラッシュです。"
      ],
      "5card-omaha": [
        "手札2枚を必ず使い、最も強い5枚のハイを作ります。",
        "手札5枚から必ず2枚、共有カードから必ず3枚を使います。ポットリミットで、コール後のポット額がレイズ幅の上限です。",
        "community",
        "high",
        "highPot",
        "手札 A♠ K♦ 9♣ 8♦ 7♣、ボード Q♠ J♠ 10♠ 3♦ 2♥。手札にスペードが1枚しかないのでフラッシュにはなりません。"
      ],
      "5card-omaha-hi-lo": [
        "ハイとローの片方、または両方を狙います。",
        "ハイ・ローそれぞれに手札5枚から2枚、共有カードから3枚を使います。別の組み合わせでも構いません。コール後のポット額がレイズ幅の上限です。",
        "community",
        "{high} ローは8以下の異なるランク5枚が必要です。Aは低く、ストレートやフラッシュは不問。最も高いカードから順に比べます。",
        "split",
        "手札の A♠ 2♦ とボードの 3♣ 4♥ 5♠ で、5ハイのローが成立します。同じ5枚はハイではストレートです。"
      ],
      "2-7-triple-draw": [
        "ペア・ストレート・フラッシュを避け、最も低い5枚を作ります。",
        "伏せ札5枚から、交換したい枚数を選びます。最後は手札5枚すべてを使います。",
        "draw",
        "Aは高く、ストレートとフラッシュは不利です。ペアなどのない手同士では、最も高いカードから順に比べ、最初に差が出たところで低い方が勝ちます。",
        "lowPot",
        "7♣ 5♦ 4♥ 3♠ 2♣ が最強です。7-6-5-4-3 はストレートなのでこの手に負けます。"
      ],
      "razz": [
        "7枚から最も低い5枚を作ります。",
        "配られた公開札と伏せ札7枚から5枚を使います。共有カードも、ロー成立の最低条件もありません。最初の公開札が最も高い席がブリングインです。",
        "stud",
        "Aは低く、ストレートとフラッシュは不問です。ペアなしがペアありに勝ちます。最も高いカードから順に比べ、低い方が勝ちます。",
        "lowPot",
        "A♠ 2♥ 3♦ 4♣ 5♥ K♠ K♦ から A-2-3-4-5 を選ぶと5ハイ。ストレートでもローでは不利になりません。"
      ],
      "razzdugi": [
        "同じ7枚からラズとバドゥーギの両方を狙います。",
        "ラズ用の5枚とバドゥーギ用の最大4枚を別々に選び、同じカードを両方に使えます。最初の公開札が最も高い席がブリングインです。",
        "stud",
        "ラズはAを低く扱い、ストレートとフラッシュは不問。バドゥーギは異なるランク・スートの枚数を優先し、同じ枚数なら最も高いカードから低い方を比べます。両方でAは低く扱います。",
        "各ポットをラズとバドゥーギで半分ずつ分け、成立の最低条件はありません。同じ人が両方を取ることもでき、ラズとバドゥーギを別々に配る場合、半分に割った端数はラズに渡ります。{sharedWinners}",
        "A♠ 2♥ 3♦ 4♣ 5♥ K♠ K♦ なら、ラズは5ハイ、バドゥーギは A-2-3-4 の4枚です。"
      ],
      "badugi": [
        "ランクとスートが重ならないカードをできるだけ多く集め、低い役を作ります。",
        "手札は伏せ札4枚。同じランクや同じスートのカードを役に重ねて使えません。",
        "draw",
        "4枚は3枚より強く、次いで2枚、1枚。同じ枚数では最も高いカードから低い方を比べます。Aは低く扱います。",
        "lowPot",
        "A♠ 2♥ 3♦ 4♣ は4枚のバドゥーギ。A♥ 2♦ 3♣ 4♥ はハートが重なり、3枚しか役に使えません。"
      ],
      "stud": [
        "7枚から最も強い5枚のハイを作ります。",
        "共有カードはなく、自分の伏せ札と公開札から自由に5枚を選びます。最初の公開札が最も低い席がブリングインです。",
        "{stud} この種目では、第4ストリートに公開ペアがある場合、20のベットも選べます。",
        "high",
        "highPot",
        "A♠ A♥ A♦ K♣ K♦ 6♠ 3♥ なら、Aの3枚とKの2枚でフルハウスです。"
      ],
      "stud-hi-lo": [
        "7枚からハイとローを作り、片方または両方を狙います。",
        "自分の7枚から、ハイとローそれぞれに5枚を選びます。同じ5枚を使う必要はありません。最初の公開札が最も低い席がブリングインです。",
        "stud",
        "{high} ローは8以下の異なるランク5枚が必要です。Aは低く、ストレートとフラッシュは不問。最も高いカードから順に比べます。",
        "split",
        "A♠ 2♥ 3♦ 4♣ 5♥ K♠ K♦ は、A-2-3-4-5 が5ハイのローで、ハイでは同じ5枚がストレートです。"
      ],
      "niu-niu": [
        "バンカーとの1対1の比較に勝ちます。",
        "配牌前に練習用チップの賭け額を決めます。ディーラーがバンカーとなり、支払いをカバーできる対戦相手と個別に比較します。",
        "賭け額を選び、Deal & Compareで5枚を配布し、すぐに比較します。",
        "Aは1、J・Q・Kは10。合計が10の倍数になる3枚を探します。残り2枚の合計の下一桁が牛1～牛9で、0なら最強の牛牛です。条件を満たす3枚がなければ牛なしです。",
        "牛の数が大きい方が勝ちます。同じなら最大カード（Aは最低）、さらにそのスート（♠ > ♥ > ♣ > ♦）を比べます。完全同点はバンカー勝ちです。純利益は1対1で、特殊役や倍率はありません。",
        "A♠ 3♥ 6♦ の合計は10。残りの K♣ 8♠ は18なので牛8です。10チップで勝つと、元の賭け額込みで20チップを受け取ります。"
      ]
    }
  }
};

export function getTableRules(game, language) {
  const text = localized[language];
  const [objective, ...parts] = text.games[game];
  const sections = parts.map((part, index) => {
    const description = (text[part] ?? part)
      .replace('{high}', text.high)
      .replace('{stud}', text.stud)
      .replace('{sharedWinners}', text.sharedWinners);
    return { label: text.labels[index], description };
  });
  const family = GAME_RULES[game].family;
  const hasStudOddChipRule = ['stud', 'razz', 'stud-hi-lo'].includes(game);
  const sidePots = family === 'banker' ? '' : [text.side, hasStudOddChipRule ? text.studOdd : ''].filter(Boolean).join(' ');
  return {
    title: text.heading,
    close: text.close,
    languageLabel: text.language,
    gameName: GAME_RULES[game].name,
    objective,
    sections,
    sidePots,
    legacy: text.legacy,
  };
}
