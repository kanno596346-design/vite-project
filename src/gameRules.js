export const GAME_RULES = Object.freeze({
  holdem: { name: "Texas Hold'em", betting: 'NL', family: 'board' },
  '5card-omaha': { name: '5 Card Omaha', betting: 'PL', family: 'board' },
  '5card-omaha-hi-lo': { name: '5 Card Omaha Hi/Lo (8 or better)', betting: 'PL', family: 'board' },
  '2-7-triple-draw': { name: '2-7 Triple Draw', betting: 'FL', family: 'draw' },
  razz: { name: 'Razz', betting: 'FL', family: 'stud' },
  razzdugi: { name: 'Razzdugi', betting: 'FL', family: 'stud' },
  badugi: { name: 'Badugi', betting: 'FL', family: 'draw' },
  stud: { name: '7 Card Stud', betting: 'FL', family: 'stud' },
  'stud-hi-lo': { name: '7 Card Stud Hi-Lo (8 or better)', betting: 'FL', family: 'stud' },
  'niu-niu': { name: 'Niu Niu', betting: 'BANK', family: 'banker' },
});
export const isStud = type => GAME_RULES[type]?.family === 'stud';
export const isNewVariant = type => ['razz', 'razzdugi', 'badugi', 'stud', 'stud-hi-lo', 'niu-niu'].includes(type);
export const isDrawStreet = state => GAME_RULES[state.gameType]?.family === 'draw' && /^draw[123]$/.test(state.street);
export const isTerminal = state => ['idle', 'showdown', 'folded'].includes(state.street);

export function rulesDescription(type) {
  const rule = GAME_RULES[type];
  if (!rule) return '';
  if (rule.betting === 'BANK') return 'Banker対戦・配牌前の賭け金・1:1配当。A=1、絵札=10。特殊役・倍率なし。同じ牛では最大カード（A低、♠>♥>♣>♦）で比較。';
  const stake = rule.betting === 'NL' ? 'No Limit・SB 5 / BB 10・最小ベット10・フルレイズ幅以上・上限Stack'
    : rule.betting === 'PL' ? 'Pot Limit・SB 5 / BB 10・最小ベット10・上限はCall後のPot'
    : isStud(type) ? 'Fixed Limit 10/20・Ante 1・Bring-in 5・3rd/4thは10、5th以降20'
    : 'Fixed Limit 10/20・SB 5 / BB 10・最初の2ラウンド10、最後の2ラウンド20';
  const extra = type === 'razzdugi' ? '。Razz / Badugiで半分ずつ（Qualifierなし）'
    : type === 'stud-hi-lo' || type === '5card-omaha-hi-lo' ? '。LOWは8以下・5種類、LOWなしはHIGHが全額'
    : type === 'razz' ? '。AはLow、ストレート・フラッシュ不問、Qualifierなし'
    : type === 'badugi' ? '。4枚・異なるランクとスート、AはLow、3回ドロー'
    : type === 'stud' ? '。4thの公開ペアでは20も選択可能'
    : type === '2-7-triple-draw' ? '。AはHigh、ストレート・フラッシュは不利、3回ドロー' : '';
  return `${stake}${rule.betting === 'FL' ? '・1ベット＋3レイズ上限' : ''}${extra}。同点端数は非Dealerへ。`;
}
