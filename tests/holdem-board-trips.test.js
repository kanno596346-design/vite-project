import test from 'node:test';
import assert from 'node:assert/strict';
import { createDeck } from '../src/deck.js';
import { evaluateBestHand, compareEvaluations } from '../src/handEvaluator.js';
import { createTable, act } from '../src/tableEngine.js';

const board=['10♣','10♠','10♥','2♥','7♦'];
const rank=c=>({A:14,K:13,Q:12,J:11}[c.slice(0,-1)]??Number(c.slice(0,-1)));
// These seats are test data, not the user's unavailable Hand #22 screenshot.
const holes=[['A♠','K♣'],['7♣','7♥'],['2♠','2♦'],['Q♣','Q♦'],['10♦','A♥'],['A♦','A♣']];
const expected=[
  ['Three of a Kind',[10,14,13]],['Full House',[10,7]],['Full House',[10,2]],
  ['Full House',[10,12]],['Four of a Kind',[10,14]],['Full House',[10,14]],
];
function showdown(hands=holes,folded=[]) {
  const s=createTable();Object.assign(s,{gameType:'holdem',handNumber:22,street:'river',board:[...board],pot:60,turn:0,pending:[0],raises:0,lastRaise:10,startStacks:Array(6).fill(1000)});
  s.seats.forEach((p,i)=>Object.assign(p,{inHand:true,folded:folded.includes(i),hand:[...hands[i]],stack:990,contribution:10,bet:0,payout:0,lastActedAt:null,evaluation:null,secondary:null}));
  const used=[...s.board,...hands.flat()];assert.equal(new Set(used).size,17);s.deck=createDeck().filter(c=>!used.includes(c));
  assert.ok(act(s,0,'check'));return s;
}
test('TTT27: every one of 1081 legal hole-card pairs matches an independent rank-count oracle',()=>{
  const remaining=createDeck().filter(c=>!board.includes(c)),counts={3:0,6:0,7:0};
  for(let i=0;i<remaining.length;i++)for(let j=i+1;j<remaining.length;j++) {
    const hand=[remaining[i],remaining[j]],ranks=hand.map(rank),evaluation=evaluateBestHand([...board,...hand]);
    let category,values;
    if(ranks.includes(10)){category=7;values=[10,Math.max(7,...ranks.filter(r=>r!==10))];}
    else {
      const pairs=[...(ranks[0]===ranks[1]?[ranks[0]]:[]),...ranks.filter(r=>r===2||r===7)];
      if(pairs.length){category=6;values=[10,Math.max(...pairs)];}
      else {category=3;values=[10,...[...ranks,7,2].sort((a,b)=>b-a).slice(0,2)];}
    }
    assert.equal(evaluation.category,category,hand.join(' '));assert.deepEqual(evaluation.values,values,hand.join(' '));
    assert.equal(evaluation.cards.length,5);assert.equal(new Set(evaluation.cards).size,5);assert.ok(evaluation.cards.every(c=>[...board,...hand].includes(c)));
    const frequencies=evaluation.cards.map(rank).reduce((m,r)=>m.set(r,(m.get(r)??0)+1),new Map());
    assert.deepEqual([...frequencies.values()].sort((a,b)=>b-a),category===7?[4,1]:category===6?[3,2]:[3,1,1]);counts[category]++;
    const bestRanks=category===7?[10,10,10,10,values[1]]:category===6?[10,10,10,values[1],values[1]]:[10,10,10,values[1],values[2]];
    assert.deepEqual(evaluation.cards.map(rank).sort((a,b)=>b-a),bestRanks.sort((a,b)=>b-a),'selected five cards must agree with the evaluation');
  }
  assert.deepEqual(counts,{3:720,6:315,7:46});
});
test('TTT27: six seats have the exact named best five-card hands; T-diamond wins Pot 60 once',()=>{
  const s=showdown();assert.equal(s.street,'showdown');assert.equal(s.pot,0);assert.equal(s.settledPot,60);
  s.seats.forEach((p,i)=>{assert.equal(p.evaluation.name,expected[i][0]);assert.deepEqual(p.evaluation.values,expected[i][1]);assert.equal(p.payout,i===4?60:0);assert.equal(p.stack,i===4?1050:990);});
  assert.deepEqual(s.awards.map(a=>[a.seat,a.amount,a.hand]),[[4,60,'Four of a Kind']]);assert.equal(s.seats.reduce((a,p)=>a+p.stack,0),6000);
  assert.deepEqual(s.history[0].awards,s.awards);assert.equal(s.history[0].number,22);s.history[0].players.forEach((p,i)=>assert.deepEqual(p.cards,holes[i]));
  const before=JSON.stringify(s);assert.equal(act(s,0,'check'),false);assert.equal(JSON.stringify(s),before);
});
test('TTT27: folded four-of-a-kind cannot beat the best remaining full house',()=>{
  const s=showdown(holes,[4]);assert.equal(s.seats[4].evaluation,null);assert.deepEqual(s.awards.map(a=>[a.seat,a.amount]),[[5,60]]);assert.equal(s.seats[5].evaluation.name,'Full House');
});
test('TTT27: tied aces-full split Pot 60 into 30/30 without suit tiebreaks',()=>{
  const hands=[['A♠','A♥'],['7♣','7♥'],['2♠','2♦'],['Q♣','Q♦'],['K♠','K♥'],['A♦','A♣']];
  const s=showdown(hands);assert.equal(s.seats[0].payout,30);assert.equal(s.seats[5].payout,30);assert.equal(s.awards.reduce((a,x)=>a+x.amount,0),60);
});
test('TTT27: board matching cards, pocket pairs and quads kickers choose the correct five',()=>{
  for(const [hand,category,values] of [
    [['7♣','2♣'],6,[10,7]],[['2♠','K♥'],6,[10,2]],[['J♣','J♦'],6,[10,11]],
    [['10♦','2♠'],7,[10,7]],[['10♦','A♠'],7,[10,14]],[['K♦','Q♠'],3,[10,13,12]],
  ]) {const e=evaluateBestHand([...board,...hand]);assert.equal(e.category,category);assert.deepEqual(e.values,values);}
  assert.ok(compareEvaluations(evaluateBestHand([...board,'A♠','A♥']),evaluateBestHand([...board,'K♠','K♥']))>0);
});
