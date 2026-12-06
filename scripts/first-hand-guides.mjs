export const firstHandGuides = {
  '2-7-triple-draw': {
    en: {
      title: 'Your first hand',
      steps: [
        {
          title: 'Open the 2-7 table',
          paragraphs: [
            'Select **Practice free against bots**. The **Game** menu opens with **2-7 Triple Draw** selected. Leave **Mixed game** unchecked and select **New Game**. The **Rules** button at the top right opens the table guide in English or Japanese.',
          ],
          image: 'start',
          alt: 'The 2-7 Triple Draw table with the game selected and New Game ready.',
        },
        {
          title: 'Take your turn in the first betting round',
          paragraphs: [
            'Look for **YOU** near the bottom of the table. When **Your turn** appears, use the available buttons. **Check** passes the action without adding chips. **Call** adds the indicated practice chips to match the bet. **Fold** takes you out of this hand.',
            'To see how the draws work, use Check when available or Call when you are comfortable adding the indicated practice chips.',
          ],
        },
        {
          title: 'Choose which cards to exchange',
          paragraphs: [
            'When the table says **First draw** and it is your turn, click or tap the cards you want to replace. With one selected, the button says **Draw 1**. With two selected, it says **Draw 2**. Tap a selected card again to keep it. Confirm with the draw button, or leave every card unselected and choose **Stand pat** to keep all five.',
            'The three draws are **First draw**, **Second draw**, and **Final draw**, each followed by a betting round. If everyone but one player folds, the remaining player wins immediately.',
          ],
          image: 'draw',
          alt: 'The first draw with one card selected and the Draw 1 button visible.',
        },
        {
          title: 'Read the payout and try another hand',
          paragraphs: [
            'If two or more players remain after the final betting round, the table shows **Showdown**. The payout area lists who received chips and how many. Winning seats show **WINNER**. Open **History** in the top right to review the hand, or select **Next Hand** to play again.',
          ],
          image: 'payout',
          alt: 'Showdown with the payout and Next Hand button visible.',
        },
      ],
      example: 'Aces are high. Without a pair, straight or flush, the lower hand wins by comparing cards from highest to lowest. **7♣ 5♦ 4♥ 3♠ 2♣** is the best possible hand. It beats **8♠ 6♦ 4♣ 3♥ 2♣**. It also beats **7♣ 6♦ 5♥ 4♠ 3♣**, which is a straight. Your cards will vary.',
      exampleTitle: 'How to read your low hand',
      start: 'Start a free hand of 2-7 Triple Draw',
    },
    ja: {
      title: '最初の1ハンド',
      steps: [
        {
          title: '2-7の練習テーブルを開く',
          paragraphs: [
            '「Bot相手に無料で練習する」を押すと、**Game** に **2-7 Triple Draw** が選ばれています。**Mixed game** のチェックが外れていることを確認し、**New Game** を押します。卓は英語表示です。説明は右上の **Rules → 日本語** で読めます。',
          ],
          image: 'start',
          alt: '2-7 Triple Drawが選択され、New Gameが表示された練習テーブル。',
        },
        {
          title: '最初のベットに対応する',
          paragraphs: [
            '画面下の **YOU** が自分の席です。**Your turn** が表示されたら、下のボタンを見ます。**Check** はチップを追加せずに順番を渡し、**Call** は表示された額を出して現在のベットに合わせます。**Fold** するとこのハンドから降ります。',
            '交換までの流れを試したいときは、Checkが表示されていればCheckを選びます。練習用チップを出す場面では、表示額を確認してCallします。',
          ],
        },
        {
          title: '交換するカードを選ぶ',
          paragraphs: [
            '中央が **First draw** になり、順番が来たら、交換したい自分のカードをタップします。1枚なら **Draw 1**、2枚なら **Draw 2** と表示されます。選んだカードをもう一度タップすると選択を外せます。交換ボタンを押すとカードが入れ替わります。全部そのままなら、何も選ばず **Stand pat** を押します。',
            '交換は **First draw → Second draw → Final draw** の順で最大3回。そのたびにベットがあります。先にほかの全員が降りれば、その時点で残った1人が勝ちます。',
          ],
          image: 'draw',
          alt: '最初の交換でカードを1枚選び、Draw 1が表示された画面。',
        },
        {
          title: '勝者と配当を見て、次のハンドへ',
          paragraphs: [
            '最後まで複数人が残ると **Showdown** になります。画面下の配当欄で、どの席が何チップ受け取ったかを確認しましょう。勝った席には **WINNER** が表示されます。右上の **History** で経過を振り返り、次も試すときは **Next Hand** を押します。',
          ],
          image: 'payout',
          alt: 'ショーダウンと配当、Next Handが表示された練習テーブル。',
        },
      ],
      example: 'Aは高く、ペア・ストレート・フラッシュは不利です。どれもない手同士なら、高いカードから順に比べ、最初に差がついたところで低い方が勝ちます。**7♣ 5♦ 4♥ 3♠ 2♣** は最強の手で、**8♠ 6♦ 4♣ 3♥ 2♣** に勝ちます。**7♣ 6♦ 5♥ 4♠ 3♣** は同じ7ハイでも、ストレートなので最強の手に負けます。実際に配られるカードは毎回変わります。',
      exampleTitle: '手札を見るコツ',
      start: '2-7トリプルドローを無料で練習する',
    },
  },
};

export function firstHandImageFiles() {
  return Object.entries(firstHandGuides).flatMap(([game, translations]) =>
    [...new Set(Object.values(translations).flatMap(guide =>
      guide.steps.map(step => step.image).filter(Boolean)))].flatMap(image =>
      ['mobile', 'desktop'].map(screen => game + '/' + image + '-' + screen + '.png')));
}
