import test from 'node:test';
import assert from 'node:assert/strict';
import { createDeck } from '../src/deck.js';
import { evaluateNiuNiu, evaluateAceToFive } from '../src/variantEvaluator.js';
import { compareEvaluations } from '../src/handEvaluator.js';
import { createTable, startHand, act, legalActions, evaluateSeat } from '../src/tableEngine.js';

const noNiu=['A♠','A♥','A♦','A♣','2♥'];
for(let category=0;category<=10;category++)test(`Niu category ${category}: independent point-total fixture and displayed name`,()=>{
  const hand=category===0?noNiu:['K♠','Q♥','J♦','A♣',category===1?'10♥':category===2?'A♥':`${category-1}♥`];
  const e=evaluateNiuNiu(hand);
  assert.equal(e.category,category);
  assert.equal(e.name,category===0?'No Niu':category===10?'Niu Niu':`Niu ${category}`);
  assert.equal(e.triple.length,category===0?0:3);
});
test('Niu equal categories compare highest rank, then suit; identical evaluation compares equal',()=>{
  const spade=evaluateNiuNiu(['K♠','Q♥','J♦','A♣','9♥']);
  const heart=evaluateNiuNiu(['K♥','Q♠','J♣','A♦','9♣']);
  const queen=evaluateNiuNiu(['Q♦','J♥','10♠','A♥','9♦']);
  assert.equal(spade.category,10);assert.equal(heart.category,10);assert.equal(queen.category,10);
  assert.ok(compareEvaluations(spade,heart)>0);assert.ok(compareEvaluations(heart,queen)>0);
  assert.equal(compareEvaluations(spade,structuredClone(spade)),0);
  // Distinct legal hands cannot share the same highest physical card; suit breaks rank ties.
});
const bull=['K♠','Q♥','J♦','10♣','10♥'];
const seven=['3♠','7♣','10♦','4♦','3♥'];
for(const [name,hands,delta] of [
  ['banker loses both',[noNiu,bull,seven],[-4,2,2]],
  ['banker wins both',[bull,noNiu,seven],[4,-2,-2]],
  ['banker wins one and loses one',[seven,bull,noNiu],[0,2,-2]],
])test(`Niu 1:1 covered wagers: ${name}, both sides reconcile and settle once`,()=>{
  const s=createTable({count:3});s.seats[0].stack=5;assert.ok(startHand(s,'niu-niu'));
  const before=s.seats.map(p=>p.stack);assert.equal(s.dealer,0);assert.equal(legalActions(s).max,2);
  const used=hands.flat();assert.equal(new Set(used).size,15);
  const deal=[];for(let n=0;n<5;n++)for(const h of hands)deal.push(h[n]);
  s.deck=[...createDeck().filter(c=>!used.includes(c)),...deal.reverse()];
  assert.ok(act(s,s.turn,'deal',2));assert.equal(s.street,'showdown');assert.equal(s.pot,0);
  assert.deepEqual(s.seats.map(p=>p.stack),before.map((n,i)=>n+delta[i]));
  assert.deepEqual(s.seats.map(p=>p.hand),hands);assert.equal(s.settledPot,8);
  assert.equal(s.awards.reduce((n,a)=>n+a.amount,0),8);
  assert.equal(s.seats.reduce((n,p)=>n+p.stack,0),before.reduce((a,b)=>a+b,0));
  assert.equal(new Set([...s.deck,...s.seats.flatMap(p=>p.hand)]).size,52);
  const settled=JSON.stringify(s);assert.equal(act(s,0,'deal',2),false);assert.equal(JSON.stringify(s),settled);
});
test('Niu invalid, fractional, unfunded wagers reject without changing cards or chips',()=>{
  const s=createTable({count:3});s.seats[0].stack=5;startHand(s,'niu-niu');
  for(const amount of [0,-1,1.5,3,NaN,Infinity]){const before=JSON.stringify(s);assert.equal(act(s,s.turn,'deal',amount),false);assert.equal(JSON.stringify(s),before);}
});

function finalHand(type,hands,{board=[],pot=9}={}){
  const s=createTable({count:3});s.gameType=type;s.handNumber=1;s.street=type==='stud-hi-lo'?'seventh':'river';
  s.turn=1;s.pending=[1];s.raises=0;s.lastRaise=10;s.dealer=0;s.board=board;s.startStacks=[1000,1000,1000];
  const used=[...hands.flat(),...board];assert.equal(new Set(used).size,used.length);
  hands=[...hands,createDeck().filter(c=>!used.includes(c)).slice(0,hands[0].length)];
  assert.equal(pot%3,0);s.pot=pot;
  s.seats.forEach((p,i)=>Object.assign(p,{inHand:true,folded:i===2,hand:hands[i],contribution:pot/3,stack:1000-pot/3,bet:0,lastActedAt:null,payout:0}));
  s.deck=createDeck().filter(c=>![...hands.flat(),...board].includes(c));return s;
}
const cases={
  '5card-omaha-hi-lo':{
    board:['3♠','4♦','5♣','K♠','9♥'],
    low:['A♥','2♥','8♥','9♠','10♦'],high:['6♦','7♥','Q♠','Q♣','J♦'],
    weak:['K♥','K♦','Q♠','J♥','10♣'],tie:['A♦','2♦','8♦','9♣','10♣'],
    noLow:[['Q♥','Q♦','8♥','9♠','10♦'],['K♥','K♦','Q♠','J♥','10♣']],
  },
  'stud-hi-lo':{
    board:[],low:['A♠','2♦','3♣','4♠','5♦','K♣','Q♣'],
    high:['A♥','K♥','Q♥','J♥','9♥','10♣','8♣'],
    weak:['6♠','8♣','3♥','9♦','J♣','Q♥','Q♠'],
    tie:['A♦','2♣','3♦','4♥','5♠','K♦','Q♦'],
    noLow:[['K♠','K♥','K♦','J♣','10♥','9♣','8♦'],['Q♠','Q♥','Q♦','J♦','6♣','9♥','8♣']],
  },
};
for(const [type,c] of Object.entries(cases)){
  for(const [name,hands,payout] of [
    ['different High/Low and odd Pot 9',[c.low,c.high],[4,5,0]],
    ['one player scoops High/Low',[c.low,c.weak],[9,0,0]],
    ['no qualifying Low pays High alone',c.noLow,type==='stud-hi-lo'?[9,0,0]:[0,9,0]],
    ['both halves tied award one odd chip left of dealer',[c.low,c.tie],[4,5,0]],
  ])test(`${type}: ${name}`,()=>{
    const s=finalHand(type,hands,{board:c.board});assert.ok(act(s,1,'check'));
    assert.equal(s.street,'showdown');assert.equal(s.pot,0);assert.deepEqual(s.seats.map(p=>p.payout),payout);
    assert.equal(s.seats.reduce((n,p)=>n+p.stack,0),3000);assert.equal(s.awards.reduce((n,a)=>n+a.amount,0),9);
    const settled=JSON.stringify(s);assert.equal(act(s,1,'check'),false);assert.equal(JSON.stringify(s),settled);
  });
}
test('Stud/8 manual-play regression: separate High +108 / Low +108 from Pot 216',()=>{
  const c=cases['stud-hi-lo'],s=finalHand('stud-hi-lo',[c.low,c.high],{pot:216});
  assert.ok(act(s,1,'check'));assert.deepEqual(s.awards.map(a=>[a.seat,a.part,a.amount]),[[1,'High',108],[0,'Low',108]]);
  assert.equal(s.pot,0);assert.equal(s.history[0].pot,216);assert.equal(s.seats.reduce((n,p)=>n+p.stack,0),3000);
});
test('8-or-better boundary accepts eight-high, rejects nine-high and paired five-card lows',()=>{
  assert.ok(evaluateAceToFive(['A♣','2♦','3♥','4♠','8♣'],8));
  assert.equal(evaluateAceToFive(['A♣','2♦','3♥','4♠','9♣'],8),null);
  assert.equal(evaluateAceToFive(['A♣','2♦','3♥','4♠','4♣'],8),null);
});
for(const type of ['5card-omaha-hi-lo','stud-hi-lo'])test(`${type}: game evaluator accepts exactly eight, rejects nine-high`,()=>{
  const s=createTable();s.gameType=type;
  if(type==='5card-omaha-hi-lo'){
    s.seats[0].hand=['A♣','2♦','J♥','J♠','10♣'];s.board=['3♥','4♠','8♣','K♦','Q♠'];
    assert.deepEqual(evaluateSeat(s,s.seats[0]).low.values,[-8,-4,-3,-2,-1]);
    s.board[2]='9♣';
  }else{
    s.seats[0].hand=['A♣','2♦','3♥','4♠','8♣','K♦','Q♠'];
    assert.deepEqual(evaluateSeat(s,s.seats[0]).low.values,[-8,-4,-3,-2,-1]);
    s.seats[0].hand[4]='9♣';
  }
  assert.equal(evaluateSeat(s,s.seats[0]).low,null);
});
