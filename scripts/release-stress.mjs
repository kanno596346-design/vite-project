import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createTable, startHand, getNextHandPlan, act, legalActions, finished } from '../src/tableEngine.js';
import { botStep } from '../src/tableBot.js';
import { GAME_RULES } from '../src/gameRules.js';

const handsPerGame=Number(process.env.MIXTABLE_STRESS_HANDS??1000);
let seed=0x23a10b4f;
const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};
const integer=n=>Math.floor(random()*n);
const originalRandom=Math.random;
Math.random=random;
const results=[];
let current;
function verify(s,total) {
  assert.ok(Number.isSafeInteger(s.pot)&&s.pot>=0,'invalid pot');
  assert.equal(s.seats.reduce((sum,p)=>sum+p.stack,0)+s.pot,total,'chips lost/duplicated');
  for(const p of s.seats)for(const key of ['stack','bet','contribution','payout'])assert.ok(Number.isSafeInteger(p[key])&&p[key]>=0,`${p.id} invalid ${key}: ${p[key]}`);
  const cards=[...s.deck,...s.discards,...s.board,...s.seats.flatMap(p=>p.hand)];
  assert.equal(cards.length,52);assert.equal(new Set(cards).size,52);
  assert.ok(cards.every(c=>typeof c==='string'&&/^(A|K|Q|J|10|[2-9])[♠♥♦♣]$/.test(c)));
  if(finished(s)){assert.equal(s.pot,0);assert.equal(s.turn,null);assert.equal(s.awards.reduce((a,x)=>a+x.amount,0),s.settledPot);}
}
function play(s,total,counters) {
  for(let n=0;!finished(s);n++) {
    assert.ok(n<600,`stalled ${s.gameType} ${s.street}`);
    const id=s.turn,o=legalActions(s);assert.notEqual(id,null);
    let action,amount,ok;
    if(id!==0&&random()<0.5){ok=botStep(s,random);counters.bot++;}
    else {
      const roll=random();
      if(o.draw){action='draw';amount=s.seats[id].hand.map((_,i)=>i).filter(()=>random()<0.65);}
      else if(o.deal){action='deal';amount=1+integer(o.max);}
      else if(o.fold&&roll<0.06)action='fold';
      else if(o.raise&&roll<0.34){action='raise';amount=o.rule==='FL'?o.bigRaiseTo&&random()<0.4&&o.bigRaiseTo<=s.seats[id].stack+s.seats[id].bet?o.bigRaiseTo:o.min:random()<0.4?o.max:o.min+integer(o.max-o.min+1);}
      else action=o.call?'call':'check';
      ok=act(s,id,action,amount);counters[action]=(counters[action]??0)+1;
    }
    assert.ok(ok,`rejected legal action ${action} ${amount} ${JSON.stringify(o)}`);
    verify(s,total);
  }
  const settled=JSON.stringify(s);assert.equal(act(s,0,'call'),false);assert.equal(act(s,0,'raise',999),false);assert.equal(act(s,0,'draw',[]),false);assert.equal(JSON.stringify(s),settled,'double settlement');
}
await mkdir('artifacts',{recursive:true});
try {
  for(const type of Object.keys(GAME_RULES)) {
    const counters={bot:0},started=Date.now();let nextHands=0;
    for(let n=0;n<handsPerGame;n++) {
      current=createTable({count:2+integer(5)});
      current.dealer=integer(current.seats.length);
      current.seats.forEach(p=>p.stack=n%4===0?1+integer(12):n%4===1?1+integer(80):100+integer(1901));
      const total=current.seats.reduce((a,p)=>a+p.stack,0);
      assert.ok(startHand(current,type));verify(current,total);play(current,total,counters);
      if(current.seats.filter(p=>p.stack>0).length>=2){
        current.mixed=n%5===0;current.handsPerGame=1;
        const expected=getNextHandPlan(current).gameType,before=current.seats.map(p=>p.stack),number=current.handNumber;
        assert.ok(startHand(current));assert.equal(current.gameType,expected);assert.equal(current.handNumber,number+1);assert.deepEqual(current.startStacks,before);verify(current,total);play(current,total,counters);nextHands++;
      }
    }
    results.push({game:type,initialHands:handsPerGame,nextHands,totalHands:handsPerGame+nextHands,actions:counters,milliseconds:Date.now()-started,passed:true});
    console.log(`${type}: ${handsPerGame+nextHands} hands passed`);
  }
  await writeFile('artifacts/release-stress-results.json',JSON.stringify({seed:'0x23a10b4f',results,totalHands:results.reduce((n,r)=>n+r.totalHands,0),failures:0},null,2));
}catch(error){
  await writeFile('artifacts/release-stress-failure.json',JSON.stringify({seed,results,error:error.stack,state:current},null,2));
  console.error(error);process.exitCode=1;
}finally{Math.random=originalRandom;}
