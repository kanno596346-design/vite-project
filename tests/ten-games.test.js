import test from 'node:test';
import assert from 'node:assert/strict';
import * as game from '../src/game.js';
import { GAME_RULES, isStud, isDrawStreet, isTerminal } from '../src/gameRules.js';
import { getBettingOptions, applyRaise } from '../src/betting.js';
import { createDeck } from '../src/deck.js';
import { evaluateAceToFive as razz, evaluateBadugi as badugi, evaluateNiuNiu as niu,
  compareEvaluations as compare, evaluateExposed } from '../src/variantEvaluator.js';
const types = Object.keys(GAME_RULES);
function cardsConsistent(s) {
  const cards = [...s.deck, ...s.playerHand, ...s.botHand, ...s.board, ...(s.discardPile ?? [])];
  assert.ok(cards.every(card => typeof card === 'string'));
  assert.equal(new Set(cards).size, cards.length);
  // Legacy board games burn cards without recording them.
  if (isStud(s.gameType) || ['badugi', 'niu-niu', '2-7-triple-draw'].includes(s.gameType)) assert.equal(cards.length, 52);
}
function play(s, strategy = 'passive', limit = 300) {
  const total = s.playerStack + s.botStack + s.pot;
  const seen = [s.street];
  for (let turn = 0; !isTerminal(s) && turn < limit; turn++) {
    assert.equal(s.toAct, 'player', `${s.gameType}/${s.street}`);
    if (s.gameType === 'niu-niu') game.playerCall(s, Math.min(10, s.playerStack, s.botStack));
    else if (isDrawStreet(s)) {
      s.selectedDiscardIndexes = s.playerHand.map((_, i) => i).filter(() => Math.random() < 0.35);
      game.playerDraw(s);
    } else if (strategy === 'fold' && s.playerStack > 0) game.playerFold(s);
    else if (strategy === 'aggressive' && getBettingOptions(s).canRaise) {
      const options = getBettingOptions(s);
      game.playerRaise(s, s.gameType === '2-7-triple-draw' ? undefined : options.defaultTo);
    } else if (s.bringInPending === 'player' || s.toCall > 0) game.playerCall(s);
    else game.playerCheck(s);
    seen.push(s.street);
    assert.equal(s.playerStack + s.botStack + s.pot, total);
    assert.ok(s.playerStack >= 0 && s.botStack >= 0);
    cardsConsistent(s);
  }
  assert.ok(isTerminal(s), `Did not finish: ${JSON.stringify(s)}`);
  assert.equal(s.pot, 0);
  return seen;
}
for (const type of types) {
  test(`${type}: 150 hands, mixed actions, both dealers, short stacks and next hand`, () => {
    const random = Math.random;
    let seed = 314159;
    Math.random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
    try {
      for (let i = 0; i < 150; i++) {
        const s = game.createInitialGameState();
        Object.assign(s, { dealer: i % 2, playerStack: i % 3 === 0 ? 1 + i % 40 : 1000,
          botStack: i % 4 === 0 ? 1 + i % 37 : 1000 });
        const total = s.playerStack + s.botStack;
        game.startNewGame(s, type);
        cardsConsistent(s);
        play(s, ['passive', 'aggressive', 'fold'][i % 3]);
        assert.equal(s.playerStack + s.botStack, total);
        if (s.playerStack > 0 && s.botStack > 0) {
          game.startNewGame(s, type);
          if (!isTerminal(s)) {
            assert.equal(s.winner, null);
            assert.equal(s.showBotCards, false);
          }
          play(s);
        } else {
          game.restartMatch(s, type);
          assert.equal(s.playerStack + s.botStack + s.pot, 2000);
          play(s);
        }
      }
    } finally { Math.random = random; }
  });
}

test('Razz wheel ignores straight/flush and ace is low; pairs and all group kickers compare correctly', () => {
  const wheel = ['A♠','2♠','3♠','4♠','5♠'];
  assert.ok(compare(razz(wheel), razz(['2♥','3♦','4♣','5♥','6♠'])) > 0);
  assert.ok(compare(razz(['K♠','Q♥','J♦','10♣','8♥']), razz(['A♠','A♥','2♦','3♣','4♥'])) > 0);
  assert.ok(compare(razz(['A♠','A♥','8♦','7♣','6♥']), razz(['2♠','2♥','5♦','4♣','3♥'])) > 0);
  assert.equal(razz([...wheel,'K♥','K♦']).category, 0);
  assert.equal(razz(['9♠','8♥','7♦','6♣','5♥'], 8), null);
  assert.equal(razz(wheel, 8).category, 0);
  assert.ok(compare(razz(['2♠','2♥','2♦','3♣','4♥']), razz(['2♠','2♥','2♦','3♣','3♥'])) > 0);
  assert.throws(() => razz(['A♠','A♠','2♦','3♣','4♥']));
});
test('Badugi optimises all subsets, distinct ranks/suits, cardinality before ranks and tie by ranks only', () => {
  const nuts = badugi(['A♠','2♥','3♦','4♣']);
  assert.equal(nuts.category, 4);
  assert.ok(compare(nuts, badugi(['K♠','Q♥','J♦','10♣'])) > 0);
  assert.ok(compare(badugi(['K♠','Q♥','J♦','10♣']), badugi(['A♠','2♥','3♦','4♦'])) > 0);
  assert.equal(badugi(['Q♦','J♦','8♦','4♦']).category, 1);
  assert.equal(badugi(['A♦','A♠','2♦','2♣']).category, 2);
  assert.equal(badugi(['A♦','2♦','3♠','4♥']).category, 3);
  assert.equal(badugi(['A♦','2♣','3♠','4♥','K♣','Q♠','J♥']).category, 4);
  assert.equal(compare(nuts, badugi(['A♥','2♠','3♣','4♦'])), 0);
});
test('Niu Niu groups three cards modulo ten; zero/face points, A low and suit tiebreak', () => {
  assert.equal(niu(['K♠','Q♥','J♦','10♣','10♥']).category, 10);
  assert.equal(niu(['A♠','2♥','7♦','3♣','4♥']).category, 7);
  assert.equal(niu(['A♠','A♥','A♦','A♣','2♥']).category, 0);
  assert.ok(compare(niu(['A♠','2♥','7♦','3♣','4♥']), niu(['A♥','2♠','7♣','3♦','3♥'])) > 0);
  assert.throws(() => niu(['K♠','K♠','J♦','10♣','10♥']));
});
function bettingState(type, extra = {}) {
  return Object.assign(game.createInitialGameState(), { gameType: type, street: 'preflop',
    playerBet: 5, botBet: 10, pot: 15, toAct: 'player', lastFullRaise: 10, ...extra });
}
test('NL min raise follows full raise, unlimited raise count, arbitrary totals, exact all-in and short raise lock', () => {
  const s = bettingState('holdem');
  assert.deepEqual([getBettingOptions(s).minTo, getBettingOptions(s).maxTo], [20,1005]);
  assert.equal(applyRaise(s, 'player', 40), true);
  assert.equal(s.lastFullRaise, 30);
  assert.equal(getBettingOptions(s, 'bot').minTo, 70);
  assert.equal(applyRaise(s, 'bot', 69), false);
  assert.equal(applyRaise(s, 'bot', 100), true);
  assert.equal(s.lastFullRaise, 60);
  for (let i = 0; i < 5; i++) {
    const who = s.toAct;
    assert.equal(applyRaise(s, who), true);
  }
  assert.ok(s.raisesThisStreet > 2);
  const short = bettingState('holdem', { playerStack: 8, acted: { player: false, bot: true } });
  assert.equal(applyRaise(short, 'player', 13), true);
  assert.equal(short.playerStack, 0);
  assert.equal(short.lastFullRaise, 10);
  assert.equal(short.raiseLockedFor, 'bot');
});
test('PL maximum includes call first; oversize/under-min bets are rejected atomically', () => {
  const s = bettingState('5card-omaha');
  assert.deepEqual([getBettingOptions(s).minTo,getBettingOptions(s).maxTo], [20,30]);
  const before = structuredClone(s);
  assert.equal(applyRaise(s, 'player', 31), false);
  assert.equal(s.pot, before.pot);
  assert.equal(applyRaise(s, 'player', 19), false);
  assert.equal(applyRaise(s, 'player', 30), true);
  assert.equal(s.pot, 40);
  assert.equal(getBettingOptions(s, 'bot').maxTo, 90);
  const sample = bettingState('5card-omaha-hi-lo', { playerBet: 0, botBet: 100, pot: 200 });
  assert.equal(getBettingOptions(sample).maxTo, 400);
});
test('Stud FL completes bring-in to ten, doubles after fourth, optional open-pair big bet only Stud high', () => {
  for (const type of ['razz','razzdugi','stud','stud-hi-lo']) {
    const s = bettingState(type, { street: 'third', playerBet: 0, botBet: 5, pot: 7 });
    assert.equal(getBettingOptions(s).minTo, 10);
    assert.equal(applyRaise(s, 'player', 10), true);
    s.street = 'fifth'; s.toAct = 'player';
    assert.equal(getBettingOptions(s).unit, 20);
  }
  const paired = bettingState('stud', { street:'fourth', playerBet:0, botBet:0, pot:20,
    playerHand:['A♠','2♠','K♦','K♥'], botHand:['3♣','4♣','5♠','8♠'] });
  assert.equal(getBettingOptions(paired).maxTo, 20);
  assert.equal(applyRaise(paired,'player',20),true);
  assert.equal(paired.studFourthBig,true);
  assert.equal(getBettingOptions(paired,'bot').minTo,40);
});

test('Stud exposed board order includes pairs; Razz reverses pairs and honours ace low', () => {
  assert.ok(compare(evaluateExposed(['2♠','2♥']),evaluateExposed(['A♠','K♥']))>0);
  assert.ok(compare(evaluateExposed(['A♠','2♥'],true),evaluateExposed(['3♠','3♥'],true))>0);
});
test('Badugi exactly three draws and 0..4 cards on both dealer positions; folds/double-showdown are safe', () => {
  const random = Math.random; Math.random = () => 0.99;
  try {
    for (const dealer of [0,1]) for (let count=0; count<=4; count++) {
      const s=game.createInitialGameState();s.dealer=dealer;game.startNewGame(s,'badugi');
      if(s.toCall>0)game.playerCall(s);else game.playerCheck(s);
      for(let r=1;r<=3;r++){
        assert.equal(s.street,`draw${r}`);
        const old=[...s.playerHand];s.selectedDiscardIndexes=Array.from({length:count},(_,i)=>i);game.playerDraw(s);
        old.forEach((card,i)=>assert.equal(s.playerHand[i]===card,i>=count));
        assert.equal(s.street,`bet${r}`);
        assert.deepEqual(s.drawHistory.at(-1).order,s.dealer===0?['bot','player']:['player','bot']);
        game.playerCheck(s);
      }
      assert.equal(s.street,'showdown');
      const settled=structuredClone(s);game.showdown(s);assert.deepEqual(s,settled);
    }
  }finally{Math.random=random;}
});

function finalFixture(type, playerHand, botHand, pot=101) {
  return Object.assign(game.createInitialGameState(), { gameType:type,
    street:type==='badugi'?'bet3':'seventh', playerHand,botHand,pot,
    acted:{player:true,bot:true},bringInPending:null });
}
test('new showdown known winners: Razz, Stud high, Stud/8 scoop and no qualifier, Razzdugi split', () => {
  const scenarios=[
    ['razz',['A♠','2♥','3♦','4♣','5♥','K♣','Q♦'],['6♠','2♣','3♥','4♦','5♣','J♣','Q♥'],'player'],
    ['stud',['A♠','A♥','A♦','2♣','3♥','4♣','9♦'],['K♠','K♥','K♦','2♦','3♣','4♥','10♦'],'player'],
    ['stud-hi-lo',['A♠','2♥','3♦','4♣','5♥','K♣','Q♦'],['6♠','8♣','3♥','9♦','J♣','Q♥','Q♣'],'player'],
    ['stud-hi-lo',['K♠','K♥','K♦','J♣','10♥','9♣','8♦'],['Q♠','Q♥','Q♦','J♦','6♣','9♥','8♣'],'player'],
    ['razzdugi',['A♠','2♠','3♠','4♥','5♦','K♠','Q♠'],['A♥','2♦','3♣','6♠','9♣','J♦','Q♥'],'split'],
    ['badugi',['K♠','Q♥','J♦','10♣'],['A♣','2♣','3♣','4♥'],'player'],
  ];
  for(const [type,p,b,winner] of scenarios){
    const s=finalFixture(type,p,b);game.showdown(s);
    assert.equal(s.winner,winner,type);assert.equal(s.pot,0);
    assert.equal(s.playerStack+s.botStack,2101);
    assert.equal(s.showBotCards,true);
    const settled=structuredClone(s);game.showdown(s);assert.deepEqual(s,settled);
  }
});
test('Stud bring-in is low for high games, high for Razz, suit tiebreak only for forced action',()=>{
  const random=Math.random;let seed=19;
  Math.random=()=>((seed=(seed*1664525+1013904223)>>>0)/2**32);
  const ranks={A:14,K:13,Q:12,J:11};const suits={'♣':0,'♦':1,'♥':2,'♠':3};
  try{for(const type of ['stud','stud-hi-lo','razz','razzdugi'])for(let i=0;i<40;i++){
    const s=game.createInitialGameState();game.startNewGame(s,type);
    const low=['razz','razzdugi'].includes(type);
    const value=card=>{const raw=card.slice(0,-1);const r=ranks[raw]??Number(raw);return low&&r===14?1:r;};
    const p=s.playerHand[2],b=s.botHand[2];
    const difference=value(p)-value(b)||suits[p.slice(-1)]-suits[b.slice(-1)];
    assert.equal(s.bringIn,(low?difference>0:difference<0)?'player':'bot');
    assert.equal(s.pot>=7,true);assert.equal(s.street,'third');
  }}finally{Math.random=random;}
});
test('Stud fourth street starts with strongest exposed board, Razz with lowest; check cannot evade bring-in',()=>{
  const random=Math.random;Math.random=()=>0.99;
  try{
    for(const [type,pUp,bUp,pNext,bNext,first] of [
      ['stud','K♥','A♣','K♦','2♦','player'],
      ['stud-hi-lo','K♥','A♣','3♦','2♦','bot'],
      ['razz','K♥','2♣','8♦','3♦','bot'],
      ['razzdugi','A♥','K♣','8♦','3♦','player'],
    ]){
      const p=['4♠','5♠',pUp],b=['6♥','7♥',bUp],burn='Q♠';
      const all=[...p,...b,pNext,bNext,burn];assert.equal(new Set(all).size,9);
      const s=Object.assign(game.createInitialGameState(),{gameType:type,street:'third',dealer:1,
        playerHand:p,botHand:b,deck:[...createDeck().filter(c=>!all.includes(c)),bNext,pNext,burn],
        discardPile:[],toAct:'player',acted:{player:false,bot:true},bringInPending:null});
      game.playerCheck(s);assert.equal(s.street,'fourth');
      assert.equal(s.acted.bot,first==='bot');assert.equal(s.acted.player,false);
    }
    const s=game.createInitialGameState();game.startNewGame(s,'razz');
    assert.equal(s.bringInPending,'player');const before=structuredClone(s);
    game.playerCheck(s);assert.deepEqual(s,before);
    game.playerCall(s);assert.notEqual(s.street,'third');
  }finally{Math.random=random;}
});
test('new-game invalid actions and bad showdown cards cannot discard pot or settle twice',()=>{
  for(const type of ['razz','razzdugi','stud','stud-hi-lo','badugi']){
    const s=game.createInitialGameState();game.startNewGame(s,type);
    const before=structuredClone(s);game.startNewGame(s,type);assert.deepEqual(s,before);
    const invalid=finalFixture(type,['A♠','A♠','3♦','4♣','5♥','K♣','Q♦'],['6♠','2♣','3♥','4♦','5♣','J♣','Q♥']);
    const original=structuredClone(invalid);assert.throws(()=>game.showdown(invalid));assert.deepEqual(invalid,original);
  }
  const bank=game.createInitialGameState();game.startNewGame(bank,'niu-niu');
  for(const amount of [0,-1,1.5,NaN,Infinity,1001]){
    game.playerCall(bank,amount);assert.equal(bank.pot,0);assert.equal(bank.playerHand.length,0);
    assert.equal(bank.playerStack,1000);
  }
  game.playerCall(bank,17);assert.equal(bank.street,'showdown');
  assert.equal(bank.playerStack+bank.botStack,2000);
  const paid=structuredClone(bank);game.playerCall(bank,17);assert.deepEqual(bank,paid);
});

test('new stud/draw games: every short-stack combination 1..12 and both seats terminates',()=>{
  const random=Math.random;Math.random=()=>0.99;
  try{for(const type of ['razz','razzdugi','badugi','stud','stud-hi-lo']){
    for(let p=1;p<=12;p++)for(let b=1;b<=12;b++)for(const dealer of [0,1]){
      const s=game.createInitialGameState();Object.assign(s,{playerStack:p,botStack:b,dealer});
      game.startNewGame(s,type);play(s);assert.equal(s.playerStack+s.botStack,p+b);
    }
  }}finally{Math.random=random;}
});
test('Razzdugi and Stud/8 double ties split a whole pot once and use non-dealer for an odd chip',()=>{
  for(const type of ['razzdugi','stud-hi-lo'])for(const dealer of [0,1])for(const pot of [10,11]){
    const s=finalFixture(type,['A♠','2♥','3♦','4♣','5♠','6♥','7♦'],
      ['A♥','2♦','3♣','4♠','5♥','6♦','7♣'],pot);s.dealer=dealer;
    game.showdown(s);assert.equal(s.winner,'tie');
    assert.equal(s.playerStack,1000+Math.floor(pot/2)+(dealer===1?pot%2:0));
    assert.equal(s.playerStack+s.botStack,2000+pot);
  }
});
