import test from 'node:test';
import assert from 'node:assert/strict';
import { createTable, getNextHandPlan, startHand, legalActions, act, finished } from '../src/tableEngine.js';
import { GAME_RULES } from '../src/gameRules.js';
import { evaluateBestHand, evaluateDeuceToSeven } from '../src/handEvaluator.js';
import { evaluateAceToFive, evaluateBadugi, evaluateNiuNiu } from '../src/variantEvaluator.js';

function complete(s) {
  const streets=new Set();
  for(let n=0;n<300&&!finished(s);n++) {
    streets.add(s.street);const o=legalActions(s),id=s.turn;
    assert.ok(act(s,id,o.draw?'draw':o.deal?'deal':o.call?'call':'check',o.draw?[]:o.deal?Math.min(10,o.max):undefined));
  }
  assert.equal(s.street,'showdown');assert.equal(s.pot,0);
  assert.equal(s.seats.reduce((sum,p)=>sum+p.stack,0),s.startStacks.reduce((a,b)=>a+b,0));
  assert.equal(new Set([...s.deck,...s.discards,...s.board,...s.seats.flatMap(p=>p.hand)]).size,52);
  return streets;
}
function assertStarted(s, type, previous) {
  assert.equal(s.gameType,type);assert.equal(s.handNumber,previous.number+1);
  assert.deepEqual(s.startStacks,previous.stacks);
  const nextDealer=s.seats.find(p=>p.id>previous.dealer&&p.stack+p.contribution>0)??s.seats.find(p=>p.stack+p.contribution>0);
  assert.equal(s.dealer,nextDealer.id);
  const family=GAME_RULES[type].family;
  const count=family==='stud'?3:family==='banker'?0:type==='holdem'?2:type==='badugi'?4:5;
  assert.ok(s.seats.filter(p=>p.inHand).every(p=>p.hand.length===count));
  assert.equal(s.street,family==='stud'?'third':family==='banker'?'wager':'preflop');
  assert.equal(legalActions(s).rule,family==='banker'?undefined:GAME_RULES[type].betting);
  assert.deepEqual(s.board,[]);assert.deepEqual(s.discards,[]);assert.deepEqual(s.awards,[]);
  assert.ok(s.seats.every(p=>!p.evaluation&&!p.secondary));
}
function snapshot(s){return {number:s.handNumber,dealer:s.dealer,stacks:s.seats.map(p=>p.stack)};}

for(const limit of [1,2,4,6])test(`mixed ${limit} hands/game: preview equals every next deal for a complete default rotation`,()=>{
  const s=createTable();s.mixed=true;s.handsPerGame=limit;
  for(let n=0;n<s.rotation.length*limit+1;n++) {
    const expected=s.rotation[Math.floor(n/limit)%s.rotation.length],before=snapshot(s),serialized=JSON.stringify(s);
    // An outdated UI selection must not override an in-progress Mixed block.
    const plan=getNextHandPlan(s,'holdem');assert.equal(plan.gameType,expected);assert.equal(JSON.stringify(s),serialized);
    assert.ok(startHand(s,'holdem'));assertStarted(s,expected,before);assert.equal(s.rotationHands,n%limit+1);
    const streets=complete(s);
    if(GAME_RULES[expected].family==='draw')for(const street of ['draw1','bet1','draw2','bet2','draw3','bet3'])assert.ok(streets.has(street));
    if(GAME_RULES[expected].family==='stud')for(const street of ['third','fourth','fifth','sixth','seventh'])assert.ok(streets.has(street));
  }
});
test('reported Hand #8: Omaha preview is Omaha before boundary, 2-7 exactly at boundary',()=>{
  for(const limit of [4,6]) {
    const s=createTable();s.mixed=true;s.handsPerGame=limit;
    for(let n=0;n<8;n++){assert.ok(startHand(s));complete(s);}
    assert.equal(s.gameType,'5card-omaha');assert.equal(s.handNumber,8);
    const expected=limit===4?'2-7-triple-draw':'5card-omaha';assert.equal(getNextHandPlan(s).gameType,expected);
    const before=snapshot(s);assert.ok(startHand(s,'5card-omaha'));assertStarted(s,expected,before);complete(s);
    if(limit===4)for(const p of s.seats)assert.deepEqual(p.evaluation,evaluateDeuceToSeven(p.hand));
  }
});
test('Mixed OFF continues the current game past the boundary and re-enabling honours the preview',()=>{
  const s=createTable();s.mixed=true;s.handsPerGame=1;startHand(s,'5card-omaha');complete(s);
  assert.equal(getNextHandPlan(s).gameType,'2-7-triple-draw');s.mixed=false;
  for(let n=0;n<3;n++){assert.equal(getNextHandPlan(s).gameType,'5card-omaha');startHand(s);complete(s);assert.equal(s.gameType,'5card-omaha');}
  s.mixed=true;assert.equal(getNextHandPlan(s).gameType,'2-7-triple-draw');startHand(s);complete(s);assert.equal(s.gameType,'2-7-triple-draw');
});
test('changing the block length updates the same plan used by startHand',()=>{
  const s=createTable();s.mixed=true;s.handsPerGame=6;startHand(s,'5card-omaha');complete(s);
  s.handsPerGame=1;assert.equal(getNextHandPlan(s).gameType,'2-7-triple-draw');
  s.handsPerGame=4;assert.equal(getNextHandPlan(s).gameType,'5card-omaha');startHand(s);complete(s);assert.equal(s.gameType,'5card-omaha');
  s.handsPerGame=2;assert.equal(getNextHandPlan(s).gameType,'2-7-triple-draw');startHand(s);complete(s);assert.equal(s.gameType,'2-7-triple-draw');
});
test('all ten games can rotate without carrying over previous evaluation, board, blinds or draw state',()=>{
  const s=createTable();s.mixed=true;s.handsPerGame=1;s.rotation=Object.keys(GAME_RULES);
  for(const type of [...s.rotation,'holdem']) {
    const before=snapshot(s);assert.equal(getNextHandPlan(s).gameType,type);assert.ok(startHand(s));assertStarted(s,type,before);complete(s);
    for(const p of s.seats.filter(p=>p.inHand)) {
      if(type==='2-7-triple-draw')assert.deepEqual(p.evaluation,evaluateDeuceToSeven(p.hand));
      if(type==='badugi')assert.deepEqual(p.evaluation,evaluateBadugi(p.hand));
      if(type==='razz'||type==='razzdugi')assert.deepEqual(p.evaluation,evaluateAceToFive(p.hand));
      if(type==='stud'||type==='stud-hi-lo')assert.deepEqual(p.evaluation,evaluateBestHand(p.hand));
      if(type==='niu-niu')assert.deepEqual(p.evaluation,evaluateNiuNiu(p.hand));
    }
  }
});
test('empty/invalid rotation, custom first game, busts and rejected active-hand starts are safe',()=>{
  for(const rotation of [[],['unknown'],['badugi']]) {
    const s=createTable();s.mixed=true;s.handsPerGame=1;s.rotation=rotation;
    assert.ok(startHand(s,'5card-omaha'));const before=JSON.stringify(s);assert.equal(startHand(s),false);assert.equal(JSON.stringify(s),before);complete(s);
    const expected=rotation[0]==='badugi'?'badugi':'5card-omaha';assert.equal(getNextHandPlan(s).gameType,expected);assert.ok(startHand(s));complete(s);
  }
  const s=createTable();s.mixed=true;s.handsPerGame=1;startHand(s);complete(s);s.seats[1].stack=0;
  const before=snapshot(s);startHand(s);assertStarted(s,'5card-omaha',before);assert.equal(s.dealer,2);assert.equal(s.seats[1].inHand,false);complete(s);
});
