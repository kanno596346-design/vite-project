import { legalActions, act } from './tableEngine.js';
import { evaluateBadugi, rankOf, combinations } from './variantEvaluator.js';
import { evaluateDeuceToSeven, compareEvaluations } from './handEvaluator.js';

export function chooseDiscards(type,hand) {
  if(type==='badugi'){const keep=evaluateBadugi(hand).cards;return hand.flatMap((c,i)=>keep.includes(c)?[]:[i]);}
  // Keep a made ten-low or better; otherwise keep the best distinct low ranks.
  const e=evaluateDeuceToSeven(hand);
  if(e.category===8 && Math.max(...hand.map(c=>rankOf(c)))<=10)return [];
  let keep=[];
  for(const c of [...hand].sort((a,b)=>rankOf(a)-rankOf(b)))if(rankOf(c)<=9&&!keep.some(x=>rankOf(x)===rankOf(c)))keep.push(c);
  if(keep.length===5) {
    // A straight/flush must be broken even if all ranks are low.
    keep=combinations(keep,4).sort((a,b)=>Math.max(...a.map(c=>rankOf(c)))-Math.max(...b.map(c=>rankOf(c))))[0];
  }
  return hand.flatMap((c,i)=>keep.includes(c)?[]:[i]);
}
export function botStep(s,random=Math.random) {
  const id=s.turn,p=s.seats[id],o=legalActions(s);
  if(!p||id===0)return false;
  if(o.draw)return act(s,id,'draw',chooseDiscards(s.gameType,p.hand));
  if(o.deal)return act(s,id,'deal',Math.min(10,o.max));
  // Use game-specific completed-hand quality; never high-poker scoring for low games.
  let quality=0.4;
  if(s.gameType==='badugi')quality=evaluateBadugi(p.hand).category/4;
  else if(s.gameType==='2-7-triple-draw') {const e=evaluateDeuceToSeven(p.hand);quality=e.category===8?(15-Math.max(...p.hand.map(c=>rankOf(c))))/8:0.2;}
  else if(['razz','razzdugi'].includes(s.gameType))quality=new Set(p.hand.filter(c=>rankOf(c,true)<=8).map(c=>rankOf(c,true))).size/p.hand.length;
  else quality=Math.min(0.9,0.3+new Set(p.hand.map(c=>rankOf(c))).size/p.hand.length*0.2);
  const r=random();
  if(o.call&&o.callAmount>Math.max(30,p.stack*0.18)&&r>quality)return act(s,id,'fold');
  if(o.raise&&r<quality*0.15)return act(s,id,'raise',o.min);
  return act(s,id,o.call?'call':'check');
}
