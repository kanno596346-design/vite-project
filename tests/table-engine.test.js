import test from 'node:test';
import assert from 'node:assert/strict';
import { createTable, startHand, legalActions, act, finished, pots, evaluateSeat } from '../src/tableEngine.js';
import { botStep, chooseDiscards } from '../src/tableBot.js';
import { GAME_RULES } from '../src/gameRules.js';
import { createDeck } from '../src/deck.js';

function invariant(s,total) {
  assert.equal(s.seats.reduce((sum,p)=>sum+p.stack,0)+s.pot,total,'chips conserved');
  assert.ok(s.seats.every(p=>Number.isSafeInteger(p.stack)&&p.stack>=0));
  const cards=[...s.deck,...s.discards,...s.board,...s.seats.flatMap(p=>p.hand)];
  if(s.handNumber){assert.equal(cards.length,52);assert.equal(new Set(cards).size,52,'unique complete deck');}
}
function finishHand(s,random=()=>0.99) {
  let guard=0;const streets=[];
  while(!finished(s)) {
    assert.ok(++guard<500,`stalled ${s.gameType} ${s.street}`);streets.push(s.street);
    const id=s.turn,o=legalActions(s);
    assert.notEqual(id,null,`${s.street} needs actor`);
    const before = [s.street, s.turn, s.events.length];
    let ok;
    if(id!==0)ok=botStep(s,random);
    else if(o.draw)ok=act(s,id,'draw',s.seats[id].hand.map((_,i)=>i));
    else if(o.deal)ok=act(s,id,'deal',Math.min(10,o.max));
    else if(o.raise&&random()<0.15)ok=act(s,id,'raise',o.min);
    else ok=act(s,id,o.call?'call':'check');
    assert.ok(ok,`rejected turn ${s.gameType} ${s.street} ${JSON.stringify(o)}`);
    assert.notDeepEqual([s.street, s.turn, s.events.length], before, 'accepted action did not advance play');
  }
  return streets;
}
let seed=71237;
const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};
for(const type of Object.keys(GAME_RULES)) {
  test(`table ${type}: 100 consecutive hands in one match with per-seat settlement`, () => {
    const table = createTable({ count: 6, stack: 10000 });
    for (let hand = 1; hand <= 100; hand++) {
      const startingStacks = table.seats.map(seat => seat.stack);
      const previousDealer = table.dealer;
      assert.ok(startHand(table, type), `hand ${hand} could not start`);
      assert.equal(table.handNumber, hand);
      assert.equal(table.gameType, type);
      assert.equal(table.dealer, (previousDealer + 1) % table.seats.length);
      assert.deepEqual(table.startStacks, startingStacks);
      finishHand(table);
      invariant(table, 60000);
      assert.equal(table.street, 'showdown');
      assert.equal(table.turn, null);
      assert.equal(table.pot, 0);
      assert.equal(table.awards.reduce((sum, award) => sum + award.amount, 0), table.settledPot);
      for (const seat of table.seats) {
        const payout = table.awards.filter(award => award.seat === seat.id).reduce((sum, award) => sum + award.amount, 0);
        assert.equal(seat.payout, payout);
        assert.equal(seat.stack, startingStacks[seat.id] - seat.contribution + payout);
      }
      assert.equal(table.history.length, Math.min(hand, 50));
      assert.equal(table.history[0].number, hand);
      assert.deepEqual(table.history[0].awards, table.awards);
    }
  });
  test(`table ${type}: 2–6 seats, normal/short stacks, 100 hands, next hand and conservation`,()=>{
    for(let hand=0;hand<100;hand++) {
      const count=2+hand%5,s=createTable({count});
      s.seats.forEach(p=>p.stack=hand%3===0?1+Math.floor(rng()*35):1000);
      const total=s.seats.reduce((a,p)=>a+p.stack,0);
      assert.ok(startHand(s,type));invariant(s,total);
      finishHand(s,rng);invariant(s,total);assert.equal(s.history.length,1);
      const dealer=s.dealer, stacks=s.seats.map(p=>p.stack);
      if(stacks.filter(Boolean).length>=2){assert.ok(startHand(s));assert.notEqual(s.dealer,dealer);finishHand(s);invariant(s,total);assert.equal(s.history.length,2);}
    }
  });
  if(type!=='niu-niu')test(`table ${type}: fold ends hand and all-in settles`,()=>{
    const s=createTable();startHand(s,type);
    while(!finished(s)) {
      const o=legalActions(s);
      if(o.draw)act(s,s.turn,'draw',[]);else act(s,s.turn,'fold');
    }
    invariant(s,6000);assert.equal(s.street,'folded');assert.equal(s.awards.length,1);
    const t=createTable();t.seats.forEach(p=>p.stack=3+p.id);startHand(t,type);finishHand(t);invariant(t,33);
  });
}
test('six-seat order: dealer, blinds, big blind option and postflop first',()=>{
  const s=createTable();startHand(s);assert.equal(s.dealer,0);assert.equal(s.seats[1].role,'SB');assert.equal(s.seats[2].role,'BB');assert.equal(s.turn,3);
  for(const id of [3,4,5,0,1]){assert.equal(s.turn,id);assert.ok(act(s,id,'call'));}
  assert.equal(s.turn,2);assert.equal(s.street,'preflop');assert.ok(act(s,2,'check'));assert.equal(s.street,'flop');assert.equal(s.turn,1);
});
test('heads-up button is SB and acts first preflop, last postflop',()=>{
  const s=createTable({count:2});startHand(s);assert.equal(s.turn,0);act(s,0,'call');act(s,1,'check');assert.equal(s.street,'flop');assert.equal(s.turn,1);
});
test('NL/PL bounds, illegal/off-turn actions are atomic, short all-in does not reopen',()=>{
  const s=createTable();startHand(s);assert.equal(legalActions(s).min,20);
  const before=JSON.stringify(s);assert.equal(act(s,0,'fold'),false);assert.equal(act(s,3,'raise',19),false);assert.equal(act(s,3,'raise',NaN),false);assert.equal(JSON.stringify(s),before);
  act(s,3,'raise',30);assert.equal(legalActions(s).min,50);
  const p=createTable();startHand(p,'5card-omaha');assert.equal(legalActions(p).max,35);assert.equal(act(p,p.turn,'raise',36),false);
  const t=createTable({count:3});t.seats[2].stack=35;startHand(t);act(t,0,'raise',30);act(t,1,'call');act(t,2,'raise',35);assert.equal(legalActions(t).raise,false);
});
test('2-7 all three draws, zero through five replacements, recycled cards never duplicate',()=>{
  for(let n=0;n<=5;n++) {
    const s=createTable();startHand(s,'2-7-triple-draw');let stages=[];
    while(!finished(s)) {
      stages.push(s.street);const id=s.turn,o=legalActions(s),p=s.seats[id];
      if(o.draw){const old=[...p.hand];assert.ok(act(s,id,'draw',Array.from({length:n},(_,i)=>i)));old.forEach((c,i)=>assert.equal(c===p.hand[i],i>=n));}
      else assert.ok(act(s,id,o.call?'call':'check'));
      invariant(s,6000);
    }
    for(const street of ['preflop','draw1','bet1','draw2','bet2','draw3','bet3'])assert.ok(stages.includes(street));
    assert.equal(s.street,'showdown');assert.equal(s.events.filter(x=>x.action==='draw').length,18);
  }
});
test('side pots have correct thresholds and eligibility',()=>{
  const s=createTable({count:4});s.seats.forEach((p,i)=>Object.assign(p,{inHand:true,folded:i===3,contribution:[50,100,200,200][i]}));
  assert.deepEqual(pots(s),[{amount:200,eligible:[0,1,2]},{amount:150,eligible:[1,2]},{amount:200,eligible:[2]}]);
});
test('2-7 BOT retains made low, breaks straight, pair, flush and ace',()=>{
  assert.deepEqual(chooseDiscards('2-7-triple-draw',['7♣','5♦','4♥','3♠','2♣']),[]);
  for(const h of [['6♣','5♦','4♥','3♠','2♣'],['7♣','5♣','4♣','3♣','2♣'],['A♣','5♦','4♥','3♠','2♣'],['7♣','7♦','4♥','3♠','2♣']])assert.ok(chooseDiscards('2-7-triple-draw',h).length);
});
test('mixed rotation preserves stacks; active new hand rejected; busted seats sit out',()=>{
  const s=createTable();s.mixed=true;s.handsPerGame=1;s.rotation=['holdem','badugi','razz'];
  for(const type of ['holdem','badugi','razz','holdem']){assert.ok(startHand(s));assert.equal(s.gameType,type);const before=JSON.stringify(s);assert.equal(startHand(s),false);assert.equal(JSON.stringify(s),before);finishHand(s);invariant(s,6000);}
  s.seats[4].stack=0;startHand(s);assert.equal(s.seats[4].inHand,false);assert.deepEqual(s.seats[4].hand,[]);finishHand(s);
});
test('Omaha exact 2+3 and stud low qualifiers use existing evaluators',()=>{
  const s=createTable();s.gameType='5card-omaha';s.board=['2♠','3♠','4♠','9♦','K♥'];
  const p=s.seats[0];p.hand=['A♥','A♦','Q♠','J♠','10♠'];assert.notEqual(evaluateSeat(s,p).high.name,'フラッシュ');
  s.gameType='stud-hi-lo';p.hand=['A♣','2♦','3♥','4♠','5♣','K♣','Q♣'];assert.ok(evaluateSeat(s,p).low);
});
function riverFixture(type,hands,board,contributions,folded=[]) {
  const s=createTable({count:hands.length});s.gameType=type;s.street='river';s.handNumber=1;s.dealer=0;s.events=[];s.startStacks=hands.map((_,i)=>1000);s.board=board;s.pending=[hands.length-1];s.turn=hands.length-1;s.raises=0;s.lastRaise=10;s.openPairBig=false;
  s.seats.forEach((p,i)=>Object.assign(p,{inHand:true,folded:folded.includes(i),hand:hands[i],stack:1000-contributions[i],contribution:contributions[i],bet:0,lastActedAt:null,payout:0}));s.pot=contributions.reduce((a,b)=>a+b,0);s.deck=createDeck().filter(c=>!hands.flat().includes(c)&&!board.includes(c));return s;
}
test('known multiway side-pot settlement: main winner cannot win upper side pots; folded chips stay',()=>{
  const s=riverFixture('holdem',[['A♠','A♥'],['K♠','K♥'],['Q♠','Q♥'],['4♠','5♥']],['2♣','3♦','7♠','9♥','J♣'],[50,100,200,200],[3]);
  s.pending=[2];s.turn=2;assert.ok(act(s,2,'check'));assert.equal(s.street,'showdown');assert.deepEqual(s.seats.map(p=>p.payout),[200,150,200,0]);invariant(s,4000);
  const before=JSON.stringify(s);assert.equal(act(s,2,'check'),false);assert.equal(JSON.stringify(s),before);
});
test('Omaha Hi/Lo three-way double tie splits whole pot fairly, single odd chip left of dealer',()=>{
  const hands=[['A♥','2♥','8♥','9♠','10♦'],['A♦','2♦','8♦','9♥','10♣'],['A♣','2♣','8♣','9♦','10♥']],board=['3♠','4♠','5♦','K♣','Q♣'];
  const s=riverFixture('5card-omaha-hi-lo',hands,board,[2,2,2]);assert.ok(act(s,2,'check'));assert.deepEqual(s.seats.map(p=>p.payout),[2,2,2]);invariant(s,3000);
  const t=riverFixture('holdem',[['2♠','3♥'],['2♥','3♦'],['2♦','3♣']],['A♠','K♠','Q♠','J♠','10♠'],[1,1,1]);assert.ok(act(t,2,'check'));assert.deepEqual(t.seats.map(p=>p.payout),[1,1,1]);
  const u=riverFixture('holdem',[['A♥','2♣'],['A♦','3♦'],['4♣','5♣']],['A♠','K♠','Q♥','J♦','9♥'],[1,1,1]);act(u,2,'check');assert.deepEqual(u.seats.map(p=>p.payout),[1,2,0]);
});
test('FL caps and incomplete all-in reopening; all-in players still take all draws',()=>{
  const s=createTable({count:3});startHand(s,'2-7-triple-draw');act(s,0,'raise',20);act(s,1,'raise',30);act(s,2,'raise',40);assert.equal(legalActions(s).raise,false);
  const t=createTable({count:3});t.seats[2].stack=15;startHand(t,'2-7-triple-draw');act(t,0,'call');act(t,1,'call');act(t,2,'raise',15);assert.equal(legalActions(t).raise,true);finishHand(t);assert.equal(t.events.filter(e=>e.action==='draw'&&e.seat===2).length,3);invariant(t,2015);
});
test('invalid draw selection is atomic; six players discard five repeatedly without own cards returning',()=>{
  const s=createTable();startHand(s,'2-7-triple-draw');while(!s.street.startsWith('draw')){const o=legalActions(s);act(s,s.turn,o.call?'call':'check');}
  const before=JSON.stringify(s);assert.equal(act(s,s.turn,'draw',[-1]),false);assert.equal(JSON.stringify(s),before);
  while(!finished(s)){const o=legalActions(s),id=s.turn,h=[...s.seats[id].hand];if(o.draw){act(s,id,'draw',[0,1,2,3,4]);assert.ok(s.seats[id].hand.every(c=>!h.includes(c)));}else act(s,id,o.call?'call':'check');invariant(s,6000);}
});
test('Niu Niu short banker and busted human choose an active challenger, never an uncovered seat',()=>{
  const s=createTable();s.seats[0].stack=0;s.seats[2].stack=1;s.dealer=1;assert.ok(startHand(s,'niu-niu'));assert.equal(s.dealer,2);assert.equal(s.turn,1);assert.deepEqual(legalActions(s),{deal:true,min:1,max:1});assert.ok(botStep(s));assert.equal(s.street,'showdown');invariant(s,4001);
});
test('changing from a poker side-pot hand to Niu Niu clears previous pot presentation',()=>{
  const s=createTable();s.finalPots=[{amount:500,eligible:[1]},{amount:200,eligible:[2]}];assert.ok(startHand(s,'niu-niu'));assert.deepEqual(s.finalPots,[]);finishHand(s);assert.deepEqual(s.finalPots,[]);invariant(s,6000);
});
test('Stud fourth open pair permits a big raise BY twenty, then uses twenty for the street',()=>{
  const s=createTable({count:3});startHand(s,'stud');s.street='fourth';s.pending=[0,1,2];s.turn=0;s.raises=0;s.openPairBig=false;s.seats.forEach(p=>{p.bet=0;p.lastActedAt=null;});s.seats[0].hand=['A♣','2♦','7♣','7♦'];
  assert.equal(legalActions(s).bigRaiseTo,20);assert.ok(act(s,0,'raise',10));assert.equal(legalActions(s).bigRaiseTo,30);assert.ok(act(s,1,'raise',30));assert.equal(s.openPairBig,true);assert.equal(legalActions(s).min,50);assert.equal(s.raises,1);
});
test('all five BOTs fold to a human raise; uncalled chips return and YOU receives the pot once',()=>{
  const s=createTable();startHand(s);while(s.turn!==0)assert.ok(botStep(s,()=>0.99));assert.ok(act(s,0,'raise',300));
  while(!finished(s))assert.ok(botStep(s,()=>0.99));assert.equal(s.street,'folded');assert.ok(s.awards.every(a=>a.seat===0));assert.equal(s.seats[0].stack,1045);assert.ok(s.events.some(e=>e.text.includes('uncalled 290')));invariant(s,6000);
});
