// Multiplayer practice table. The verified heads-up engine remains independent.
import { createDeck, shuffle } from './deck.js';
import { GAME_RULES } from './gameRules.js';
import { evaluateBestHand, evaluateDeuceToSeven, compareEvaluations } from './handEvaluator.js';
import { combinations, evaluateAceToFive, evaluateBadugi, evaluateNiuNiu, evaluateExposed, rankOf, suitOf } from './variantEvaluator.js';

export const finished = s => ['idle', 'showdown', 'folded', 'match-over'].includes(s.street);
const live = s => s.seats.filter(p => p.inHand && !p.folded);
const able = s => live(s).filter(p => p.stack > 0);
const clockwise = (s, start, list) => [...list].sort((a,b) => ((a.id-start+s.seats.length)%s.seats.length || s.seats.length)-((b.id-start+s.seats.length)%s.seats.length || s.seats.length));
const after = (s, id, list) => clockwise(s,id,list)[0];
const family = s => GAME_RULES[s.gameType].family;
const highBet = s => Math.max(s.street==='preflop'&&able(s).length>1?10:0,...s.seats.map(p=>p.bet));
export function createTable({ count = 6, stack = 1000 } = {}) {
  if (!Number.isInteger(count) || count < 2 || count > 6 || !Number.isSafeInteger(stack) || stack < 1) throw new Error('Invalid table configuration');
  return { seats: Array.from({length:count},(_,id)=>({id,name:id===0?'YOU':`BOT ${id}`,stack,hand:[],bet:0,contribution:0,inHand:false,folded:false})),
    gameType:'holdem',street:'idle',dealer:count-1,turn:null,handNumber:0,pot:0,board:[],deck:[],discards:[],history:[],events:[],awards:[],selected:[],
    mixed:false,rotation:['holdem','5card-omaha','2-7-triple-draw','razz','badugi','stud'],handsPerGame:6,rotationHands:0 };
}
function event(s, text, extra={}) { s.events.push({street:s.street,text,...extra}); }
function pay(s,p,n,bet=true) {
  n=Math.min(p.stack,n); p.stack-=n;p.contribution+=n;s.pot+=n;if(bet)p.bet+=n;
}
function nextTurn(s,previous) {
  const candidates=live(s).filter(p=>s.pending.includes(p.id) && (s.street.startsWith('draw') || p.stack>0));
  s.turn=after(s,previous,candidates)?.id??null;
}
function resetRound(s) {
  for(const p of s.seats) {p.bet=0;p.lastActedAt=null;}
  s.raises=0;s.lastRaise=10;s.openPairBig=false;s.bringInPending=null;s.pending=able(s).map(p=>p.id);
}
export function betUnit(s) {return ['bet2','bet3','fifth','sixth','seventh'].includes(s.street)||s.openPairBig?20:10;}
export function legalActions(s,id=s.turn) {
  const p=s.seats[id];
  if(!p||id!==s.turn||finished(s)||p.folded||!p.inHand)return {};
  if(s.street.startsWith('draw'))return {draw:true};
  if(s.street==='wager')return {deal:true,min:1,max:Math.min(...live(s).filter(x=>x.id!==s.dealer).map(x=>x.stack),Math.floor(s.seats[s.dealer].stack/(live(s).length-1)))};
  if(!p.stack)return {};
  const high=highBet(s), call=Math.max(0,high-p.bet),rule=GAME_RULES[s.gameType].betting,unit=betUnit(s);
  const minimum=rule==='FL'?(high<unit?unit:high+unit):high+s.lastRaise;
  const maxStack=p.bet+p.stack;
  const maximum=rule==='FL'?Math.min(maxStack,minimum):rule==='PL'?Math.min(maxStack,high+s.pot+call):maxStack;
  const reopened=p.lastActedAt===null || high-p.lastActedAt>=(rule==='FL'?unit/2:s.lastRaise);
  const canRaise=able(s).some(x=>x.id!==id) && reopened && maximum>high && (maximum>=minimum||maximum===maxStack) && (rule!=='FL'||s.raises<3);
  const pairOption=s.gameType==='stud'&&s.street==='fourth'&&live(s).some(x=>new Set(x.hand.slice(2,4).map(c=>rankOf(c))).size===1);
  const bring=s.bringInPending===id;
  return {fold:true,check:!bring&&call===0,call:bring||call>0,callAmount:Math.min(call,p.stack),highest:high,bring,raise:canRaise,min:Math.min(minimum,maxStack),max:maximum,unit,rule,pairOption,bigRaiseTo:pairOption&&!s.openPairBig?high+20:null};
}
function exposedFirst(s) {
  const low=['razz','razzdugi'].includes(s.gameType);
  return clockwise(s,s.dealer,live(s)).reduce((best,p)=>!best||compareEvaluations(evaluateExposed(p.hand.slice(2,6),low),evaluateExposed(best.hand.slice(2,6),low))>0?p:best,null);
}
function bringSeat(s) {
  const low=['razz','razzdugi'].includes(s.gameType), suit={'♣':0,'♦':1,'♥':2,'♠':3};
  return [...live(s)].sort((a,b)=>{
    const x=a.hand[2],y=b.hand[2];
    return (rankOf(x,low)-rankOf(y,low)||suit[suitOf(x)]-suit[suitOf(y)])*(low?-1:1);
  })[0];
}
// One read-only plan is shared by the preview and the actual deal.
export function getNextHandPlan(s, requestedGame = s.gameType) {
  const configured = Number(s.handsPerGame);
  const handsPerGame = Number.isFinite(configured) ? Math.max(1, Math.min(100, Math.floor(configured))) : 6;
  const choices = Array.isArray(s.rotation) ? s.rotation.filter(type => GAME_RULES[type]) : [];
  const mixedHand = s.mixed && s.handNumber > 0;
  const rotates = !!(mixedHand && s.rotationHands >= handsPerGame && choices.length);
  const gameType = rotates ? choices[(choices.indexOf(s.gameType) + 1) % choices.length]
    : mixedHand ? s.gameType : GAME_RULES[requestedGame] ? requestedGame : s.gameType;
  return { gameType, changesGame: gameType !== s.gameType, rotates, handsPerGame };
}
export function startHand(s,type=s.gameType) {
  if(!finished(s)||!GAME_RULES[type])return false;
  const funded=s.seats.filter(p=>p.stack>0);
  if(funded.length<2){s.street='match-over';s.turn=null;return false;}
  const oldType=s.gameType;
  const plan = getNextHandPlan(s, type);
  type = plan.gameType;
  s.handsPerGame = plan.handsPerGame;
  if(plan.rotates || type!==oldType)s.rotationHands=0;
  s.gameType=type;s.rotationHands++;s.dealer=after(s,s.dealer,funded).id;s.handNumber++;
  Object.assign(s,{deck:shuffle(createDeck()),discards:[],board:[],pot:0,turn:null,awards:[],events:[],selected:[],settledPot:0,finalPots:[],drawRound:0});
  for(const p of s.seats)Object.assign(p,{inHand:p.stack>0,folded:false,hand:[],bet:0,contribution:0,lastActedAt:null,payout:0,role:'',evaluation:null,secondary:null,lastAction:''});
  s.startStacks=s.seats.map(p=>p.stack);
  if(family(s)==='banker') {
    // Reserve at least one chip per challenger before showing a legal wager.
    // A short banker can cover fewer challengers; the others sit out this hand.
    const bank=s.seats[s.dealer];
    const challengers=funded.filter(p=>p!==bank).sort((a,b)=>(a.id===0?-1:b.id===0?1:a.id-b.id));
    challengers.slice(bank.stack).forEach(p=>p.inHand=false);
    s.street='wager';s.turn=0;s.seats[s.dealer].role='BANKER';
    // If YOU is the banker or busted, a funded challenger initiates the hand.
    if(!s.seats[0].inHand||s.dealer===0)s.turn=after(s,s.dealer,live(s).filter(p=>p!==bank)).id;
    event(s,'Niu Niu · 1:1 banker table · choose a practice-chip wager');return true;
  }
  const order=clockwise(s,s.dealer,funded),cards=family(s)==='stud'?3:s.gameType==='badugi'?4:s.gameType==='holdem'?2:5;
  for(let i=0;i<cards;i++)for(const p of order)p.hand.push(s.deck.pop());
  s.street=family(s)==='stud'?'third':'preflop';resetRound(s);
  if(family(s)==='stud') {
    for(const p of funded)pay(s,p,1,false);
    const nominated=bringSeat(s);
    const bring=nominated.stack>0?nominated:after(s,nominated.id,able(s));
    if(bring){
      bring.role='BRING-IN';pay(s,bring,5);event(s,`${bring.name} bring-in ${bring.bet}`);
      s.bringInPending=bring.stack>0?bring.id:null;
      s.pending=able(s).map(p=>p.id);
      if(s.bringInPending!==null)s.turn=bring.id;else nextTurn(s,bring.id);
    }
  }else {
    const sb=funded.length===2?s.seats[s.dealer]:after(s,s.dealer,funded),bb=after(s,sb.id,funded);
    sb.role='SB';bb.role='BB';pay(s,sb,5);pay(s,bb,10);event(s,`${sb.name} SB ${sb.bet} · ${bb.name} BB ${bb.bet}`);nextTurn(s,bb.id);
    s.preflopBigBlind=bb.id;
  }
  s.pending=able(s).map(p=>p.id);
  settleProgress(s);return true;
}
function refundUncalled(s) {
  const sorted=[...s.seats].sort((a,b)=>b.bet-a.bet),p=sorted[0],extra=p.bet-(sorted[1]?.bet??0);
  if(extra>0){p.bet-=extra;p.contribution-=extra;p.stack+=extra;s.pot-=extra;event(s,`${p.name} uncalled ${extra} returned`);}
}
export function pots(s) {
  const levels=[...new Set(s.seats.map(p=>p.contribution).filter(Boolean))].sort((a,b)=>a-b);let previous=0;
  return levels.map(level=>{const contributors=s.seats.filter(p=>p.contribution>=level);const pot={amount:(level-previous)*contributors.length,eligible:contributors.filter(p=>p.inHand&&!p.folded).map(p=>p.id)};previous=level;return pot;});
}
function finish(s,folded=false) {
  if(finished(s))return;
  const remaining=live(s);s.awards=[];
  if(!folded)for(const p of remaining){const e=evaluateSeat(s,p);p.evaluation=e.high;p.secondary=e.low;}
  s.settledPot=s.pot;s.finalPots=pots(s);
  function award(amount,ids,part,potIndex){
    const ordered=clockwise(s,s.dealer,ids.map(id=>s.seats[id]));
    ordered.forEach((p,i)=>{const won=Math.floor(amount/ids.length)+(i<amount%ids.length?1:0);p.stack+=won;p.payout+=won;s.awards.push({seat:p.id,amount:won,part,potIndex,hand:part==='Low'||part==='Badugi'?p.secondary?.name:p.evaluation?.name});});
  }
  for(const [i,pot] of s.finalPots.entries()) {
    const eligible=remaining.filter(p=>pot.eligible.includes(p.id));
    if(!eligible.length)throw new Error('Pot has no eligible player');
    if(folded){award(pot.amount,[eligible[0].id],'Fold',i);continue;}
    const winners=key=>{const list=eligible.filter(p=>p[key]);if(!list.length)return [];const best=list.reduce((a,b)=>compareEvaluations(a[key],b[key])>=0?a:b);return list.filter(p=>compareEvaluations(p[key],best[key])===0).map(p=>p.id);};
    const high=winners('evaluation'),low=winners('secondary');
    if(low.length&&high.length===low.length&&high.every(id=>low.includes(id)))award(pot.amount,high,s.gameType==='razzdugi'?'Razz / Badugi':'High / Low',i);
    else if(low.length) {award(Math.ceil(pot.amount/2),high,s.gameType==='razzdugi'?'Razz':'High',i);award(Math.floor(pot.amount/2),low,s.gameType==='razzdugi'?'Badugi':'Low',i);}
    else award(pot.amount,high,'Winner',i);
  }
  s.pot=0;s.turn=null;s.pending=[];s.bringInPending=null;s.street=folded?'folded':'showdown';for(const p of s.seats)p.bet=0;
  event(s,folded?'Hand won by fold':'Showdown');
  s.history.unshift({number:s.handNumber,game:s.gameType,dealer:s.dealer,players:s.seats.map(p=>({name:p.name,start:s.startStacks[p.id],end:p.stack,contribution:p.contribution,cards:p.id===0||!p.folded&&!folded?[...p.hand]:[]})),board:[...s.board],pot:s.settledPot,awards:structuredClone(s.awards),actions:structuredClone(s.events),stakes:family(s)==='stud'?'Ante 1 / Bring-in 5 / FL 10–20':GAME_RULES[s.gameType].betting==='BANK'?'Banker 1:1':'SB 5 / BB 10'});
  s.history=s.history.slice(0,50);
}
export function evaluateSeat(s,p) {
  const h=p.hand;let high,low=null;
  if(s.gameType.startsWith('5card-omaha')) {
    for(const hole of combinations(h,2))for(const board of combinations(s.board,3)) {
      const cards=[...hole,...board],e=evaluateBestHand(cards);if(!high||compareEvaluations(e,high)>0)high=e;
      if(s.gameType.endsWith('hi-lo')){const l=evaluateAceToFive(cards,8);if(l&&(!low||compareEvaluations(l,low)>0))low=l;}
    }
  }else if(s.gameType==='2-7-triple-draw')high=evaluateDeuceToSeven(h);
  else if(s.gameType==='badugi')high=evaluateBadugi(h);
  else if(['razz','razzdugi'].includes(s.gameType)){high=evaluateAceToFive(h);if(s.gameType==='razzdugi')low=evaluateBadugi(h);}
  else {high=evaluateBestHand([...h,...s.board]);if(s.gameType==='stud-hi-lo')low=evaluateAceToFive(h,8);}
  return {high,low};
}
function advance(s) {
  refundUncalled(s);
  const previous=s.street;resetRound(s);
  if(family(s)==='draw') {
    if(previous==='bet3'){finish(s);return;}
    s.drawRound=previous==='preflop'?1:Number(previous.slice(-1))+1;s.street=`draw${s.drawRound}`;s.pending=live(s).map(p=>p.id);nextTurn(s,s.dealer);return;
  }
  if(family(s)==='board') {
    if(previous==='river'){finish(s);return;}
    s.street=previous==='preflop'?'flop':previous==='flop'?'turn':'river';
    for(let i=0;i<(s.street==='flop'?3:1);i++)s.board.push(s.deck.pop());
    nextTurn(s,s.dealer);
  }else {
    const streets=['third','fourth','fifth','sixth','seventh'];
    if(previous==='seventh'){finish(s);return;}
    s.street=streets[streets.indexOf(previous)+1];for(const p of clockwise(s,s.dealer,live(s)))p.hand.push(s.deck.pop());
    const first=exposedFirst(s);s.turn=first?.stack>0?first.id:after(s,first.id,able(s))?.id??null;
  }
  event(s,`${s.street} dealt`);
}
function settleProgress(s) {
  // At most five Stud streets or four board rounds; draws always require an explicit decision.
  for(let guard=0;guard<8;guard++) {
    if(live(s).length===1){refundUncalled(s);finish(s,true);return;}
    if(finished(s)||s.street.startsWith('draw'))return;
    s.pending=s.pending.filter(id=>s.seats[id].stack>0&&!s.seats[id].folded);
    const a=able(s);
    if(a.length<=1 && (!a.length||a[0].bet>=highBet(s)))s.pending=[];
    if(s.pending.length){if(!s.pending.includes(s.turn))nextTurn(s,s.turn??s.dealer);return;}
    advance(s);
  }
  throw new Error('Street progression exceeded guard');
}
export function act(s,id,action,amount) {
  const options=legalActions(s,id),p=s.seats[id];
  if(action==='draw')return draw(s,id,amount??[]);
  if(action==='deal'&&options.deal)return dealNiu(s,amount);
  if(!['check','call','raise','fold'].includes(action)||!options[action])return false;
  const oldHigh=highBet(s);
  if(action==='raise') {
    const optional=options.bigRaiseTo!==null&&Number(amount)===options.bigRaiseTo;
    amount=Number(amount??options.min);
    if(!Number.isSafeInteger(amount)||amount<options.min||(!optional&&amount>options.max))return false;
    if(optional && p.bet+p.stack<amount)return false;
    if(options.rule==='FL'&&amount!==options.min&&!optional)return false;
    if(optional)s.openPairBig=true;
    const full=options.rule==='FL'?(oldHigh<options.unit?amount>=options.unit:amount-oldHigh>=options.unit/2):amount-oldHigh>=s.lastRaise;
    pay(s,p,amount-p.bet);
    if(full){if(options.rule!=='FL')s.lastRaise=amount-oldHigh;else if(oldHigh>=options.unit)s.raises++;}
    s.pending=able(s).filter(x=>x.id!==id&&(x.bet<amount||full)).map(x=>x.id);
  }else if(action==='call')pay(s,p,options.callAmount);
  else if(action==='fold')p.folded=true;
  if(options.bring)s.bringInPending=null;
  p.lastActedAt=highBet(s);p.lastAction=options.bring&&action==='call'?`Bring-in ${p.bet}`:`${action}${action==='raise'?` ${amount}`:action==='call'?` ${options.callAmount}`:''}`;
  event(s,`${p.name} ${p.lastAction}`,{seat:id,action,amount:action==='raise'?amount:action==='call'?options.callAmount:0});
  s.pending=s.pending.filter(x=>x!==id);nextTurn(s,id);settleProgress(s);return true;
}
export function draw(s,id,indexes) {
  if(!legalActions(s,id).draw||!Array.isArray(indexes))return false;
  const p=s.seats[id],selected=[...new Set(indexes)];
  if(selected.some(i=>!Number.isInteger(i)||i<0||i>=p.hand.length))return false;
  if(s.deck.length+ s.discards.length<selected.length)return false;
  const discarded=selected.map(i=>p.hand[i]);
  for(const i of selected){if(!s.deck.length){s.deck=shuffle(s.discards);s.discards=[];}p.hand[i]=s.deck.pop();}
  s.discards.push(...discarded);p.lastAction=selected.length?`Draw ${selected.length}`:'Stand pat';event(s,`${p.name} ${p.lastAction}`,{seat:id,action:'draw',amount:selected.length});
  s.pending=s.pending.filter(x=>x!==id);s.selected=[];
  if(s.pending.length)nextTurn(s,id);
  else {s.street=`bet${s.drawRound}`;resetRound(s);nextTurn(s,s.dealer);settleProgress(s);}
  return true;
}
function dealNiu(s,amount=10) {
  const o=legalActions(s),w=Number(amount),bank=s.seats[s.dealer],players=live(s).filter(p=>p!==bank);
  if(!o.deal||!Number.isSafeInteger(w)||w<o.min||w>o.max)return false;
  for(let n=0;n<5;n++)for(const p of live(s))p.hand.push(s.deck.pop());
  for(const p of live(s))p.evaluation=evaluateNiuNiu(p.hand);
  for(const p of players){pay(s,p,w);pay(s,bank,w);const winner=compareEvaluations(p.evaluation,bank.evaluation)>0?p:bank;winner.stack+=2*w;winner.payout+=2*w;s.pot-=2*w;s.awards.push({seat:winner.id,amount:2*w,part:`vs ${p.name}`,hand:winner.evaluation.name});event(s,`${p.name} vs ${bank.name}: ${winner.name} +${2*w}`);}
  s.settledPot=w*players.length*2;s.turn=null;s.street='showdown';for(const p of s.seats)p.bet=0;
  s.history.unshift({number:s.handNumber,game:s.gameType,dealer:s.dealer,players:s.seats.map(p=>({name:p.name,start:s.startStacks[p.id],end:p.stack,cards:[...p.hand]})),board:[],pot:s.settledPot,awards:structuredClone(s.awards),actions:structuredClone(s.events),stakes:`Banker 1:1 · ${w} each`});s.history=s.history.slice(0,50);return true;
}
