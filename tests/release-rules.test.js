import test from 'node:test';
import assert from 'node:assert/strict';
import { createTable, startHand, act, legalActions, evaluateSeat } from '../src/tableEngine.js';
import { createDeck } from '../src/deck.js';
import { GAME_RULES } from '../src/gameRules.js';

for(const type of ['razz','razzdugi','stud','stud-hi-lo']) {
  test(`${type}: bring-in acts first; calls do not give the bring-in a second unraised option`,()=>{
    const s=createTable();startHand(s,type);const bring=s.seats.find(p=>p.role==='BRING-IN');
    assert.equal(s.turn,bring.id);assert.equal(legalActions(s).bring,true);assert.equal(legalActions(s).check,false);
    const pot=s.pot;assert.ok(act(s,bring.id,'call'));assert.equal(s.pot,pot,'bring-in was already posted');
    let guard=0;while(s.street==='third'){assert.ok(++guard<=5);const o=legalActions(s);assert.notEqual(s.turn,bring.id);assert.ok(act(s,s.turn,o.call?'call':'check'));}
    assert.equal(s.street,'fourth');assert.ok(s.seats.every(p=>p.contribution===6));
  });
  test(`${type}: ante-only all-in transfers bring-in clockwise; completion reopens response`,()=>{
    const original=Math.random;Math.random=()=>0.99;
    try{
      const sample=createTable();startHand(sample,type);const first=sample.seats.find(p=>p.role==='BRING-IN').id;
      const s=createTable();s.seats[first].stack=1;startHand(s,type);
      const bring=s.seats.find(p=>p.role==='BRING-IN');assert.equal(bring.id,(first+1)%6);assert.equal(bring.bet,5);assert.equal(s.seats[first].bet,0);
      assert.ok(act(s,bring.id,'call'));const id=s.turn;assert.ok(act(s,id,'raise',10));
      while(s.turn!==bring.id&&s.street==='third'){const o=legalActions(s);assert.ok(act(s,s.turn,o.call?'call':'check'));}
      assert.equal(s.turn,bring.id);assert.equal(legalActions(s).callAmount,5);
    }finally{Math.random=original;}
  });
}
for(const type of ['holdem','5card-omaha','5card-omaha-hi-lo','2-7-triple-draw','badugi'])test(`${type}: short BB does not lower the full preflop call for two funded players`,()=>{
  const s=createTable({count:3});s.seats[2].stack=3;startHand(s,type);assert.equal(s.turn,0);assert.equal(s.seats[2].role,'BB');
  assert.equal(legalActions(s).callAmount,10);assert.equal(legalActions(s).min,20);act(s,0,'call');assert.equal(legalActions(s).callAmount,5);
  const t=createTable({count:2});t.seats[1].stack=3;startHand(t,type);
  if(!t.street.startsWith('draw'))assert.notEqual(t.street,'preflop','lone funded SB already covers the all-in BB');
});

function finalStud(type,hands) {
  const s=createTable({count:2});s.gameType=type;s.handNumber=1;s.street='seventh';s.turn=0;s.pending=[0];s.raises=0;s.lastRaise=10;s.startStacks=[1000,1000];s.pot=186;
  s.seats.forEach((p,i)=>Object.assign(p,{inHand:true,hand:hands[i],contribution:93,stack:907,bet:0,lastActedAt:null,payout:0}));s.deck=createDeck().filter(c=>!hands.flat().includes(c));return s;
}
test('Stud/8 independently known High and Low receive 93 each from Pot 186, once',()=>{
  const s=finalStud('stud-hi-lo',[['A♥','K♥','Q♥','J♥','9♥','10♣','8♣'],['A♠','2♦','3♣','4♠','5♦','7♣','8♠']]);
  assert.ok(act(s,0,'check'));assert.equal(s.street,'showdown');assert.deepEqual(s.awards.map(a=>[a.seat,a.part,a.amount]),[[0,'High',93],[1,'Low',93]]);assert.equal(s.pot,0);assert.deepEqual(s.seats.map(p=>p.stack),[1000,1000]);
  const before=JSON.stringify(s);assert.equal(act(s,0,'check'),false);assert.equal(JSON.stringify(s),before);
});
test('Razzdugi Razz and Badugi are independently won and each receive 93',()=>{
  const s=finalStud('razzdugi',[['A♣','2♣','3♣','4♣','5♣','K♣','Q♣'],['6♥','7♦','8♠','9♣','10♠','J♦','Q♥']]);
  assert.ok(act(s,0,'check'));assert.deepEqual(s.awards.map(a=>[a.seat,a.part,a.amount]),[[0,'Razz',93],[1,'Badugi',93]]);assert.equal(s.seats[0].evaluation.category,0);assert.equal(s.seats[1].secondary.category,4);
});
test('Omaha cannot play a royal-flush board or a flush entirely in hole cards',()=>{
  for(const type of ['5card-omaha','5card-omaha-hi-lo']) {
    const s=createTable();s.gameType=type;s.board=['A♠','K♠','Q♠','J♠','10♠'];s.seats[0].hand=['2♥','3♥','4♥','5♥','6♥'];
    assert.equal(evaluateSeat(s,s.seats[0]).high.name,'High Card');assert.equal(evaluateSeat(s,s.seats[0]).low,null);
    s.board=['A♠','2♦','3♣','4♠','9♦'];s.seats[0].hand=['5♥','6♥','7♥','8♥','K♥'];const evaluation=evaluateSeat(s,s.seats[0]);assert.equal(evaluation.high.name,'Straight');if(type.endsWith('hi-lo'))assert.deepEqual(evaluation.low.values,[-6,-5,-3,-2,-1]);
  }
});
