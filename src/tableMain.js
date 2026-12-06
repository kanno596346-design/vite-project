import './table.css';
import { GAME_RULES } from './gameRules.js';
import { getTableRules } from './tableRulesContent.js';
import { createTable, startHand, getNextHandPlan, act, legalActions, finished, pots } from './tableEngine.js';
import { botStep } from './tableBot.js';
import { pokerAnalytics } from './ga4.js';

const $=id=>document.getElementById(id);
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number=n=>Number(n).toLocaleString('en-US');
const defaults={animation:true,autoNext:false,fourColor:false,sound:false,debug:false,cardSize:'normal'};
let settings={...defaults};
try{settings={...defaults,...JSON.parse(localStorage.getItem('mixtable-settings')||'{}')};}catch{}
let table=createTable(),timer=null,epoch=0,turnStarted=Date.now(),lastTurn='',autoTimer=null;
// Local practice diagnostics only. A future server must own all authoritative state.
window.tableState=table;
document.querySelector('#app').innerHTML=`
<main class="table-app">
  <header class="topbar"><div class="brand"><span class="brand-symbol" aria-hidden="true">M</span><div><h1>MIXTABLE <span>Poker</span></h1><span class="brand-caption">THE MIXED GAME ROOM</span></div></div><div class="practice-tag"><i></i> FREE PRACTICE <span>· LOCAL BOTS</span></div><nav><button id="historyOpen">History</button><button id="settingsOpen">Settings</button><button id="rulesOpen" type="button" aria-haspopup="dialog" aria-controls="rulesDialog">Rules</button></nav></header>
  <section class="table-toolbar" aria-label="Table setup"><div class="table-identity"><span class="overline">TABLE 01 · SIX SEATS</span><h2 id="gameName">Texas Hold'em</h2><span id="stakes">No Limit · 5 / 10</span></div><div class="setup"><label>Game<select id="game-select">${Object.entries(GAME_RULES).map(([key,r])=>`<option value="${key}">${escape(r.name)}</option>`).join('')}</select></label><label class="mix-toggle"><input id="mixedToggle" type="checkbox"> Mixed game</label><button id="newGame" class="button-gold">New Game</button><button id="restartMatch" hidden>Restart Match</button></div></section>
  <section class="table-stage" aria-label="Six seat poker table"><div class="table-rail"><div class="felt"><div class="felt-mark">MIXTABLE<span>PLAY THE MIX.</span></div></div></div><div id="center" class="table-center"></div><div id="seats"></div></section>
  <section class="action-dock" aria-label="Your actions"><div class="turn-message"><span class="overline" id="turnLabel">READY WHEN YOU ARE</span><p id="message" role="status" aria-live="polite">Choose a game and take your seat.</p><div class="clock-track"><span id="turnClock"></span></div></div><div class="actions-area"><div id="winnerResult" class="winner-result" hidden></div><div id="bettingControls" class="betting-controls" hidden><div class="amount-row"><label for="betAmount">Bet to</label><input id="betAmount" type="number" step="1" inputmode="numeric"><input id="betSlider" aria-label="Bet amount" type="range" step="1"></div><div id="presets" class="presets"><button data-size="min">Min</button><button data-size="half">½ Pot</button><button data-size="twoThirds">⅔ Pot</button><button data-size="pot">Pot</button><button data-size="max">Max</button></div></div><div class="action-buttons"><button id="foldButton" class="button-fold" hidden>Fold</button><button id="checkButton" hidden>Check</button><button id="callButton" hidden>Call</button><button id="raiseButton" class="button-gold" hidden>Raise</button><button id="bigBetButton" hidden>Bet 20</button><button id="drawButton" class="button-gold" hidden>Stand pat</button></div></div></section>
  <footer class="table-footer"><span id="practiceNotice">Experimental · Free · No guarantees · Practice and entertainment only · No real-money gambling</span><span id="rotationInfo">Single game</span><button id="footerRulesOpen" type="button" aria-haspopup="dialog" aria-controls="rulesDialog">Table rules</button></footer>
  <details id="debugPanel" hidden><summary>Developer Debug</summary><pre id="debugText"></pre></details>
  <dialog id="settingsDialog"><div class="dialog-title"><h2>Table settings</h2><button data-close="settingsDialog" aria-label="Close settings">✕</button></div><div class="settings-list">${[['animation','Animations'],['sound','Action sounds'],['autoNext','Auto next hand (5 seconds)'],['fourColor','Four color deck'],['debug','Developer debug']].map(([key,label])=>`<label>${label}<input type="checkbox" id="setting-${key}"></label>`).join('')}<label>Card size<select id="cardSize"><option value="normal">Normal</option><option value="large">Large</option></select></label><label>Seats (next restart)<select id="seatCount">${[2,3,4,5,6].map(n=>`<option ${n===6?'selected':''}>${n}</option>`).join('')}</select></label><label>Hands per mixed game<input id="handsPerGame" type="number" min="1" max="100" value="6"></label></div><p class="muted">Mixed rotation: Hold'em → Omaha → 2-7 → Razz → Badugi → Stud. Settings stay on this device.</p></dialog>
  <dialog id="historyDialog"><div class="dialog-title"><h2>Hand history</h2><button data-close="historyDialog" aria-label="Close history">✕</button></div><div id="historyContent"></div></dialog>
  <dialog id="rulesDialog" aria-labelledby="rulesTitle">
    <div class="dialog-title">
      <h2 id="rulesTitle">Table rules</h2>
      <button type="button" data-close="rulesDialog" aria-label="Close rules" autofocus>✕</button>
    </div>
    <div class="rules-languages" role="group" aria-label="Rules language">
      <button type="button" data-rules-language="en" lang="en" aria-pressed="true">English</button>
      <button type="button" data-rules-language="ja" lang="ja" aria-pressed="false">日本語</button>
    </div>
    <div id="rulesText"></div>
    <a id="rulesLegacyLink" href="${import.meta.env.BASE_URL}?heads-up=1">Open original heads-up practice table</a>
  </dialog>
</main>`;

function cards(hand,{hidden=false,stud=false,selectable=false,player=false,folded=false}={}) {
  return hand.map((card,i)=>{
    const back=hidden&&(!stud||i<2||i===6),selected=table.selected.includes(i),suit=card.slice(-1),rank=card.slice(0,-1).replace('10','T');
    const cls=`card ${back?'card-back':`suit-${{'♠':'spade','♥':'heart','♦':'diamond','♣':'club'}[suit]}`} ${stud&&i>=2&&i<6?'exposed':''} ${selectable&&selected?'discard-selected':''}`;
    const content=back?'<span class="back-emblem">M</span>':`<span class="card-corner">${rank}<small>${suit}</small></span><span class="card-suit">${suit}</span>`;
    return selectable?`<button class="${cls}" data-discard-index="${i}" aria-pressed="${selected}" aria-label="${escape(card)}${selected?' selected for exchange':''}">${content}</button>`:`<div class="${cls}" aria-label="${back?'Hidden card':escape(card)}${stud&&i>=2&&i<6?' exposed':''}">${content}</div>`;
  }).join('');
}
function renderSeats() {
  const stud=GAME_RULES[table.gameType].family==='stud',show=table.street==='showdown';
  $('seats').innerHTML=table.seats.map(p=>{
    const winner=p.payout>0,turn=table.turn===p.id&&!finished(table),out=!p.inHand&&table.handNumber>0;
    return `<article class="seat seat-${p.id} ${p.id===0?'human':''} ${turn?'active':''} ${p.folded?'folded':''} ${winner?'winner':''} ${out?'sitting-out':''}" data-seat="${p.id}" aria-label="${escape(p.name)}${turn?' acting':''}"><div class="seat-cards ${p.hand.length>5?'seven-cards':''}">${cards(p.hand,{hidden:p.id!==0&&(!show||p.folded),stud,selectable:p.id===0&&turn&&table.street.startsWith('draw')})}</div><div class="seat-info"><span class="avatar">${p.id===0?'Y':p.id}</span><div class="seat-name-stack"><strong>${p.name}</strong><span class="stack">${number(p.stack)}</span></div><div class="seat-markers">${table.dealer===p.id?'<span class="dealer-marker">D</span>':''}${p.role?`<span class="role-marker">${p.role}</span>`:''}</div></div><div class="seat-status">${winner?`<strong>WINNER +${number(p.payout)}</strong>`:out?'Sitting out':p.folded?'Fold':p.inHand&&p.stack===0&&!finished(table)?'ALL-IN':turn?(p.id===0?'Your turn':'Thinking…'):escape(p.lastAction||'Ready')}</div>${p.bet?`<div class="seat-bet"><span class="chip-icon"></span>${number(p.bet)}</div>`:''}${show&&!p.folded&&p.evaluation?`<div class="hand-name">${escape(p.evaluation.name)}${p.secondary?` / ${escape(p.secondary.name)}`:''}</div>`:''}</article>`;
  }).join('');
  for(let id=table.seats.length;id<6;id++)$('seats').insertAdjacentHTML('beforeend',`<div class="seat seat-${id} empty-seat">OPEN SEAT</div>`);
}
function renderCenter() {
  const rule=GAME_RULES[table.gameType],terminal=finished(table)&&table.handNumber;
  const labels={idle:'Ready to play',preflop:'Preflop',flop:'Flop',turn:'Turn',river:'River',draw1:'First draw',bet1:'First draw betting',draw2:'Second draw',bet2:'Second draw betting',draw3:'Final draw',bet3:'Final betting',third:'Third street',fourth:'Fourth street',fifth:'Fifth street',sixth:'Sixth street',seventh:'Seventh street',showdown:'Showdown',folded:'Hand complete',wager:'Choose wager','match-over':'Match complete'};
  const side=!terminal?(table.seats.some(p=>p.inHand&&p.stack===0)?pots(table).slice(1):[]):table.finalPots?.slice(1)??[];
  $('center').classList.toggle('settled', Boolean(terminal));
  $('center').innerHTML=`<span class="street-label">${labels[table.street]??table.street}</span><div class="pot-display"><span>${terminal?'AWARDED':'TOTAL POT'}</span><strong>${number(terminal?table.settledPot:table.pot)}</strong></div>${side.length?`<div class="side-pots">${side.map((p,i)=>`Side ${i+1}: ${number(p.amount)}`).join(' · ')}</div>`:''}${rule.family==='board'?`<div class="board-cards">${cards(table.board)}${Array.from({length:5-table.board.length},()=>'<span class="board-slot"></span>').join('')}</div>`:''}${terminal?'':rule.family==='draw'?'<p class="center-note">Build your low hand.<br>Three draws. Every decision counts.</p>':rule.family==='stud'?'<p class="center-note">Gold-edged cards are exposed.<br>Read the table.</p>':''}`;
}
function renderActions() {
  const o=legalActions(table,0),done=finished(table),own=table.turn===0;
  const payout = $('winnerResult');
  payout.hidden = !done || table.awards.length === 0;
  payout.innerHTML = table.awards.map(award =>
    escape(`${table.seats[award.seat].name} · ${award.part} +${number(award.amount)}`)
  ).join('<br>');
  for(const id of ['foldButton','checkButton','callButton','raiseButton','drawButton','bigBetButton']){$(id).hidden=true;$(id).disabled=true;}
  const show=(id,text)=>{$(id).hidden=false;$(id).disabled=false;$(id).textContent=text;};
  if(own){if(o.fold)show('foldButton','Fold');if(o.check)show('checkButton','Check');if(o.call)show('callButton',o.bring?`Bring-in ${number(table.seats[0].bet)}`:`Call ${number(o.callAmount)}`);if(o.raise)show('raiseButton',`${table.seats.some(p=>p.bet>0)?'Raise':'Bet'} ${o.rule==='FL'?number(o.min):''}`);if(o.bigRaiseTo&&o.raise&&table.seats[0].bet+table.seats[0].stack>=o.bigRaiseTo)show('bigBetButton',`Big bet to ${o.bigRaiseTo}`);if(o.draw)show('drawButton',table.selected.length?`Draw ${table.selected.length}`:'Stand pat');if(o.deal)show('callButton','Deal & Compare');}
  const variable=own&&(o.deal||o.raise&&o.rule!=='FL');$('bettingControls').hidden=!variable;
  if(variable){const input=$('betAmount'),min=o.min,max=o.max;input.min=min;input.max=max;input.value=Math.min(max,Math.max(min,Number(input.value)|| (o.deal?Math.min(10,max):min)));$('betSlider').min=min;$('betSlider').max=max;$('betSlider').value=input.value;$('presets').hidden=!!o.deal;}
  $('newGame').disabled=!done||table.seats.filter(p=>p.stack>0).length<2;$('newGame').textContent=table.handNumber?'Next Hand':'New Game';
  $('restartMatch').hidden=!(done&&table.handNumber);$('game-select').disabled=!done||(table.mixed&&table.handNumber>0);$('mixedToggle').disabled=!done;
  $('gameName').textContent=GAME_RULES[table.gameType].name;
  $('stakes').textContent=`${{NL:'No Limit · 5 / 10',PL:'Pot Limit · 5 / 10',FL:GAME_RULES[table.gameType].family==='stud'?'Fixed Limit · Ante 1 · Bring-in 5 · 10 / 20':'Fixed Limit · 5 / 10 · 10 / 20',BANK:'Banker · 1:1 · Practice chips'}[GAME_RULES[table.gameType].betting]} · Hand #${table.handNumber}`;
  $('turnLabel').textContent=done?(table.handNumber?'HAND COMPLETE':'READY WHEN YOU ARE'):own?'YOUR TURN':`${table.seats[table.turn]?.name??'TABLE'} IS THINKING`;
  $('message').textContent=done?(table.handNumber?'Review the results, then deal the next hand.':'Choose a game and take your seat.'):own?(o.draw?'Select cards to exchange, or stand pat.':o.deal?'Choose practice chips per banker comparison.':o.bring?'Confirm the bring-in or complete to the full small bet.':o.call?`${number(o.callAmount)} to call. Choose your action.`:'Check or open the betting.'):'The action continues around the table.';
  renderRotation();
  if ($('rulesDialog').open) renderRules();
  $('debugPanel').hidden=!settings.debug;if(settings.debug)$('debugText').textContent=JSON.stringify({street:table.street,deck:table.deck.length,discards:table.discards.length,pending:table.pending,turn:table.turn,pots:pots(table)},null,2);
}
function sound(){if(!settings.sound)return;try{const Audio=window.AudioContext||window.webkitAudioContext;const context=new Audio(),osc=context.createOscillator(),gain=context.createGain();osc.connect(gain);gain.connect(context.destination);gain.gain.value=0.025;osc.frequency.value=500;osc.start();gain.gain.exponentialRampToValueAtTime(0.001,context.currentTime+0.07);osc.stop(context.currentTime+0.08);osc.onended=()=>context.close();}catch{}}
function render(){
  if (table.street === 'showdown' || table.street === 'folded') {
    pokerAnalytics.end(table.street === 'folded' ? 'fold' : 'showdown');
  }
  const key=`${table.handNumber}:${table.street}:${table.turn}:${table.events.length}`;if(key!==lastTurn){turnStarted=Date.now();lastTurn=key;}
  document.documentElement.classList.toggle('no-animation',!settings.animation);document.documentElement.classList.toggle('four-color',settings.fourColor);document.documentElement.classList.toggle('large-cards',settings.cardSize==='large');
  renderSeats();renderCenter();renderActions();schedule();
}
function schedule(){
  clearTimeout(timer);clearTimeout(autoTimer);const current=++epoch;
  if(!finished(table)&&table.turn!==0)timer=setTimeout(()=>{if(current!==epoch)return;if(botStep(table))render();else {$('message').textContent='Unable to choose an action. See table rules or restart after this hand.';}},settings.animation?420:30);
  if(finished(table)&&table.handNumber&&settings.autoNext&&table.seats.filter(p=>p.stack>0).length>=2)autoTimer=setTimeout(()=>{if(current===epoch&&!document.querySelector('dialog[open]'))next();},5000);
}
function renderRotation(){
  const plan=getNextHandPlan(table,$('game-select').value);
  $('rotationInfo').textContent=table.mixed?`MIXED · ${table.rotationHands}/${plan.handsPerGame} hands · NEXT: ${GAME_RULES[plan.gameType].name}`:'Single game';
}
function next(){if(startHand(table,$('game-select').value)){$('game-select').value=table.gameType;pokerAnalytics.start(table.gameType);sound();}render();}
function action(name,amount){if(act(table,0,name,amount)){sound();render();}}
$('newGame').addEventListener('click',next);
$('restartMatch').addEventListener('click',()=>{if(!finished(table))return;const type=$('game-select').value,{mixed,handsPerGame}=table;table=createTable({count:Number($('seatCount').value)});Object.assign(table,{mixed,handsPerGame});window.tableState=table;if(startHand(table,type))pokerAnalytics.start(table.gameType);$('game-select').value=table.gameType;render();});
$('checkButton').addEventListener('click',()=>action('check'));$('foldButton').addEventListener('click',()=>action('fold'));$('callButton').addEventListener('click',()=>action(table.street==='wager'?'deal':'call',table.street==='wager'?Number($('betAmount').value):undefined));
$('raiseButton').addEventListener('click',()=>action('raise',legalActions(table,0).rule==='FL'?legalActions(table,0).min:Number($('betAmount').value)));
$('bigBetButton').addEventListener('click',()=>action('raise',legalActions(table,0).bigRaiseTo));$('drawButton').addEventListener('click',()=>action('draw',[...table.selected]));
$('betSlider').addEventListener('input',()=>{$('betAmount').value=$('betSlider').value;});$('betAmount').addEventListener('input',()=>{$('betSlider').value=$('betAmount').value;});
document.addEventListener('click',e=>{
  const card=e.target.closest('[data-discard-index]');if(card&&legalActions(table,0).draw){const i=Number(card.dataset.discardIndex);table.selected=table.selected.includes(i)?table.selected.filter(x=>x!==i):[...table.selected,i];render();document.querySelector(`[data-discard-index="${i}"]`)?.focus();}
  const preset=e.target.closest('[data-size]');if(preset){const o=legalActions(table,0),high=o.highest,call=high-table.seats[0].bet,values={min:o.min,max:o.max,half:high+Math.floor((table.pot+call)/2),twoThirds:high+Math.floor((table.pot+call)*2/3),pot:high+table.pot+call};$('betAmount').value=Math.min(o.max,Math.max(o.min,values[preset.dataset.size]));$('betSlider').value=$('betAmount').value;}
  const close=e.target.closest('[data-close]');if(close)$(close.dataset.close).close();
});
$('game-select').addEventListener('change',()=>{if(finished(table)){$('gameName').textContent=GAME_RULES[$('game-select').value].name;if ($('rulesDialog').open) renderRules();renderRotation();}});
$('mixedToggle').addEventListener('change',()=>{table.mixed=$('mixedToggle').checked;render();});
$('handsPerGame').addEventListener('change',()=>{table.handsPerGame=$('handsPerGame').value;table.handsPerGame=getNextHandPlan(table).handsPerGame;$('handsPerGame').value=table.handsPerGame;render();});
for(const key of ['animation','autoNext','fourColor','sound','debug']){$(`setting-${key}`).checked=settings[key];$(`setting-${key}`).addEventListener('change',()=>{settings[key]=$(`setting-${key}`).checked;save();});}
$('cardSize').value=settings.cardSize;$('cardSize').addEventListener('change',()=>{settings.cardSize=$('cardSize').value;save();});
function save(){try{localStorage.setItem('mixtable-settings',JSON.stringify(settings));}catch{}render();}
$('settingsOpen').addEventListener('click',()=>$('settingsDialog').showModal());

let rulesLanguage = 'en';
let renderedRules = '';
const rulesDialog = $('rulesDialog');
const languageButtons = [...rulesDialog.querySelectorAll('[data-rules-language]')];

function renderRules() {
  const game = finished(table) && (!table.mixed || table.handNumber === 0)
    ? $('game-select').value
    : table.gameType;
  const key = game + ':' + rulesLanguage;
  if (key === renderedRules) return;
  renderedRules = key;
  const rules = getTableRules(game, rulesLanguage);
  rulesDialog.lang = rulesLanguage;
  $('rulesTitle').textContent = rules.title;
  languageButtons[0].parentElement.setAttribute('aria-label', rules.languageLabel);
  rulesDialog.querySelector('[data-close]').setAttribute('aria-label', rules.close);
  for (const button of languageButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.rulesLanguage === rulesLanguage));
  }
  $('rulesText').innerHTML = `
    <h3>${escape(rules.gameName)}</h3>
    <p class="rules-objective">${escape(rules.objective)}</p>
    <dl>${rules.sections.map(({ label, description }) =>
      `<div><dt>${escape(label)}</dt><dd>${escape(description)}</dd></div>`
    ).join('')}</dl>
    ${rules.sidePots ? `<p class="rules-pot-note">${escape(rules.sidePots)}</p>` : ''}
  `;
  $('rulesLegacyLink').textContent = rules.legacy;
}

for (const button of languageButtons) {
  button.addEventListener('click', () => {
    rulesLanguage = button.dataset.rulesLanguage;
    renderRules();
    rulesDialog.scrollTop = 0;
  });
}
for (const id of ['rulesOpen', 'footerRulesOpen']) {
  $(id).addEventListener('click', () => {
    renderRules();
    rulesDialog.showModal();
    rulesDialog.scrollTop = 0;
  });
}
$('historyOpen').addEventListener('click',()=>{$('historyContent').innerHTML=table.history.length?table.history.map(h=>`<details><summary>#${h.number} · ${escape(GAME_RULES[h.game].name)} · Pot ${number(h.pot)}</summary><p>Dealer: ${table.seats[h.dealer].name} · ${escape(h.stakes)}</p><p>${h.players.map(p=>`${escape(p.name)}: ${p.start} → ${p.end}${p.cards.length?` [${p.cards.map(escape).join(' ')}]`:''}`).join('<br>')}</p><p>Board: ${h.board.map(escape).join(' ')||'—'}</p><p>${h.actions.map(a=>escape(a.text)).join('<br>')}</p><strong>${h.awards.map(a=>`${table.seats[a.seat].name} ${escape(a.part)} +${a.amount}${a.hand?` · ${escape(a.hand)}`:''}`).join('<br>')}</strong></details>`).join(''):'<p>No completed hands yet.</p>';$('historyDialog').showModal();});
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('close',schedule));
setInterval(()=>{const elapsed=Math.floor((Date.now()-turnStarted)/1000);$('turnClock').style.width=`${Math.max(0,100-elapsed/30*100)}%`;$('turnClock').setAttribute('aria-label',`${elapsed} seconds · no forced timeout`);},1000);
const requestedGame = new URLSearchParams(location.search).get('game');
if (Object.hasOwn(GAME_RULES, requestedGame)) {
  table.gameType = requestedGame;
  $('game-select').value = requestedGame;
}
render();
