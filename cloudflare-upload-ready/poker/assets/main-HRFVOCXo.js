import{_ as e,a as t,c as n,d as r,f as i,g as a,h as o,i as s,l as c,m as l,n as u,o as d,p as f,r as p,s as m,u as h,v as g,y as ee}from"./variantEvaluator-dHRqiaeA.js";function te(e){return r(e.gameType)?[`third`,`fourth`].includes(e.street)&&!e.studFourthBig?10:20:[`preflop`,`bet1`].includes(e.street)?10:20}function ne(e){return[`player`,`bot`].some(t=>{let n=e[`${t}Hand`].slice(2,4).map(e=>e.slice(0,-1));return n.length===2&&n[0]===n[1]})}function _(e,t=`player`){let r=n[e.gameType],a=t===`player`?`bot`:`player`,o=Math.max(e.playerBet,e.botBet),s=Math.max(0,o-e[`${t}Bet`]),l=r?.betting===`FL`?te(e):e.lastFullRaise??10,u=e.street===`preflop`?3:4,d=r?.betting===`FL`&&o<l?l:o+l,f=e[`${t}Bet`]+e[`${t}Stack`];if(r?.betting===`PL`&&(f=Math.min(f,e[`${t}Bet`]+e.pot+2*s)),r?.betting===`FL`){let t=e.gameType===`stud`&&e.street===`fourth`&&ne(e);f=Math.min(f,t?o+20:d)}let p=f<d&&f===e[`${t}Bet`]+e[`${t}Stack`],m=!!r&&r.betting!==`BANK`&&!i(e)&&!c(e)&&e.toAct===t&&e[`${a}Stack`]>0&&e[`${t}Stack`]>s&&e.raiseLockedFor!==t&&(r.betting!==`FL`||e.raisesThisStreet<u)&&f>o&&(f>=d||p);return{mode:r?.betting,call:s,unit:l,cap:u,minTo:d,maxTo:f,defaultTo:Math.min(d,f),canRaise:m,shortAllIn:p}}function v(e,t,n){let r=_(e,t);if(!r.canRaise)return!1;let i=n===void 0?r.defaultTo:Number(n),a=Math.max(e.playerBet,e.botBet),o=t===`player`?`bot`:`player`;if(!Number.isSafeInteger(i)||i<=a||i>r.maxTo||i<r.minTo&&i!==e[`${t}Bet`]+e[`${t}Stack`])return e.message=`ベット総額は${r.minTo}～${r.maxTo}（チップ不足時はAll-in）の整数で指定してください。`,!1;if(r.mode===`FL`&&i>r.minTo&&i!==a+20&&i!==e[`${t}Bet`]+e[`${t}Stack`])return!1;let s=i-a,c=i-e[`${t}Bet`];e[`${t}Stack`]-=c,e[`${t}Bet`]+=c,e.pot+=c;let l=r.mode===`FL`?s>=r.unit/2:s>=r.unit;return e.raiseLockedFor=!l&&e.acted[o]?o:null,l&&(e.raisesThisStreet+=1,r.mode!==`FL`&&(e.lastFullRaise=s)),e.gameType===`stud`&&e.street===`fourth`&&i>r.minTo&&(e.studFourthBig=!0),e.acted[t]=!0,e.acted[o]=!1,e.toAct=o,e.toCall=Math.max(0,e.botBet-e.playerBet),e.message=`${t===`player`?`YOU`:`BOT`} bet/raised to ${i}.`,!0}var y=e=>e===`player`?`bot`:`player`,b=e=>[`razz`,`razzdugi`].includes(e.gameType),re=(e,t)=>e[`${t}Hand`].slice(2,Math.min(6,e[`${t}Hand`].length));function x(e,t,n,r=!0){let i=Math.min(e[`${t}Stack`],Math.max(0,n));return e[`${t}Stack`]-=i,e.pot+=i,r&&(e[`${t}Bet`]+=i),i}function S(e){Object.assign(e,{playerBet:0,botBet:0,toCall:0,raisesThisStreet:0,raiseLockedFor:null,lastFullRaise:10,studFourthBig:!1,acted:{player:!1,bot:!1}})}function ie(e){let t=Math.min(e.playerBet,e.botBet);for(let n of[`player`,`bot`]){let r=e[`${n}Bet`]-t;e[`${n}Stack`]+=r,e.pot-=r,e[`${n}Bet`]=t}e.toCall=0}function C(e){return!e.bringInPending&&e.acted.player&&e.acted.bot&&(e.playerBet===e.botBet||e.playerStack===0||e.botStack===0)}function ae(e){let t=o(s(re(e,`player`),b(e)),s(re(e,`bot`),b(e)));return t===0?e.dealer===0?`bot`:`player`:t>0?`player`:`bot`}function oe(e){let t={"♣":0,"♦":1,"♥":2,"♠":3},n=e.playerHand[2],r=e.botHand[2],i=d(n,b(e))-d(r,b(e))||t[m(n)]-t[m(r)];return(b(e)?i>0:i<0)?`player`:`bot`}function w(e,t){return e.toAct=t,e.toCall=Math.max(0,e.botBet-e.playerBet),t===`bot`&&k(e),e}function se(e,t){if(!i(e))return e;if(e.playerStack<=0||e.botStack<=0)return e.message=`対戦終了です。Restart Matchで新しい対戦を開始できます。`,e;if(Object.assign(e,{gameType:t,dealer:t===`niu-niu`?1:1-e.dealer,deck:ee(g()),playerHand:[],botHand:[],board:[],discardPile:[],drawHistory:[],drawRound:0,selectedDiscardIndexes:[],pot:0,winner:null,showBotCards:!1,playerEvaluation:null,botEvaluation:null,playerLow:null,botLow:null,playerSecondary:null,botSecondary:null,bringInPending:null,bringIn:null,botDrawDone:!1}),S(e),t===`niu-niu`)return e.street=`wager`,e.toAct=`player`,e.message=`賭け金を指定し、Deal & Compareで配牌します。BOTがBanker、配当1:1・特殊役なし。`,e;let n=t===`badugi`?4:3;for(let t=0;t<n;t++)for(let t of e.dealer===0?[`bot`,`player`]:[`player`,`bot`])e[`${t}Hand`].push(e.deck.pop());if(t===`badugi`){e.street=`preflop`;let t=e.dealer===0?`player`:`bot`;return x(e,t,5),x(e,y(t),10),e.message=`Badugi：4枚配布。3回のドローで最善の異ランク・異スートを作ります。`,e.playerStack===0||e.botStack===0?e.playerStack===0&&e.playerBet>e.botBet||e.botStack===0&&e.botBet>e.playerBet?(e.acted.player=e.playerStack===0,e.acted.bot=e.botStack===0,w(e,e.playerStack===0?`bot`:`player`)):(e.acted={player:!0,bot:!0},pe(e)):w(e,t)}if(x(e,`player`,1,!1),x(e,`bot`,1,!1),e.street=`third`,e.message=`Ante 1。2枚裏＋1枚表から7thまで進みます。`,e.playerStack===0||e.botStack===0)return fe(e);let r=oe(e);return e.bringIn=r,x(e,r,5),e[`${r}Stack`]===0?(e.acted[r]=!0,w(e,y(r))):(e.bringInPending=r,w(e,r))}function ce(e){let t=p(e);return e.map((e,n)=>t.cards.includes(e)?-1:n).filter(e=>e!==-1)}function T(e,t,n){if(e.deck.length<n.length)throw Error(`Insufficient deck.`);for(let r of n)e.discardPile.push(e[`${t}Hand`][r]),e[`${t}Hand`][r]=e.deck.pop();let r=e.drawHistory.at(-1);r[t]=n.length,r.order.push(t)}function le(e,t){return Object.assign(e,{street:`draw${t}`,drawRound:t,toAct:`player`,selectedDiscardIndexes:[],botDrawDone:!1}),e.drawHistory.push({round:t,player:null,bot:null,order:[]}),e.dealer===0&&(T(e,`bot`,ce(e.botHand)),e.botDrawDone=!0),e.message=`Badugi Draw ${t}：0～4枚を選択して交換。${e.botDrawDone?` BOTは${e.drawHistory.at(-1).bot}枚交換。`:``}`,e}function ue(e){if(e.gameType!==`badugi`||!c(e)||e.toAct!==`player`)return e;let t=[...new Set(Array.isArray(e.selectedDiscardIndexes)?e.selectedDiscardIndexes:[])].filter(e=>Number.isInteger(e)&&e>=0&&e<4),n=e.botDrawDone?[]:ce(e.botHand);return e.deck.length<t.length+n.length?(e.message=`デッキ不足のため交換できません。`,e):(e.dealer===0&&!e.botDrawDone&&T(e,`bot`,n),T(e,`player`,t),e.dealer===1&&!e.botDrawDone&&T(e,`bot`,n),e.botDrawDone=!0,e.selectedDiscardIndexes=[],e.street=`bet${e.drawRound}`,S(e),e.playerStack===0||e.botStack===0?(e.acted={player:!0,bot:!0},pe(e)):(e.message=`YOU ${t.length}枚 / BOT ${e.drawHistory.at(-1).bot}枚交換。`,w(e,e.dealer===0?`bot`:`player`)))}function de(e){let t={third:`fourth`,fourth:`fifth`,fifth:`sixth`,sixth:`seventh`}[e.street];if(!t)return!1;if(e.deck.length<3)throw Error(`Insufficient deck for Stud street.`);e.discardPile.push(e.deck.pop());for(let t of e.dealer===0?[`bot`,`player`]:[`player`,`bot`])e[`${t}Hand`].push(e.deck.pop());return e.street=t,S(e),!0}function fe(e){for(ie(e);de(e););return e.acted={player:!0,bot:!0},E(e)}function pe(e){return C(e)?(ie(e),e.gameType===`badugi`?e.street===`bet3`?E(e):le(e,e.street===`preflop`?1:Number(e.street.at(-1))+1):e.street===`seventh`?E(e):e.playerStack===0||e.botStack===0?fe(e):(de(e),e.message=`${e.street}：公開カードで先手を決定。`,w(e,ae(e)))):e}function me(e,t){return Math.floor(t/2)+(e.dealer===1?t%2:0)}function he(e,t,n){if(n>0)e.playerStack+=t;else if(n<0)e.botStack+=t;else{let n=me(e,t);e.playerStack+=n,e.botStack+=t-n}}function E(e){let t=e.gameType===`badugi`?`bet3`:`seventh`;if(e.street!==t||!C(e)||e.playerBet!==e.botBet)return e;let n=e.gameType===`badugi`?4:7,r=[...e.playerHand,...e.botHand];if(e.playerHand.length!==n||e.botHand.length!==n||new Set(r).size!==r.length||r.some(e=>typeof e!=`string`||!/^(A|K|Q|J|10|[2-9])[♠♥♦♣]$/.test(e)))throw Error(`Invalid showdown hands.`);let i,s,c=null,l=null;e.gameType===`badugi`?(i=p(e.playerHand),s=p(e.botHand)):b(e)?(i=u(e.playerHand),s=u(e.botHand),e.gameType===`razzdugi`&&(c=p(e.playerHand),l=p(e.botHand))):(i=a(e.playerHand),s=a(e.botHand),e.gameType===`stud-hi-lo`&&(c=u(e.playerHand,8),l=u(e.botHand,8)));let d=o(i,s),f=!!(c||l),m=c?l?o(c,l):1:l?-1:0,h=e.playerStack;!f||d===0&&m===0?he(e,e.pot,d):(he(e,Math.ceil(e.pot/2),d),he(e,Math.floor(e.pot/2),m));let g=e.playerStack-h;return e.winner=d===0&&(!f||m===0)?`tie`:g===e.pot?`player`:g===0?`bot`:`split`,Object.assign(e,{playerEvaluation:i,botEvaluation:s,playerSecondary:c,botSecondary:l,showBotCards:!0,street:`showdown`,toAct:null,toCall:0,message:`${e.winner===`player`?`YOU WIN`:e.winner===`bot`?`BOT WINS`:e.winner===`tie`?`TIE`:`SPLIT POT`}! YOU: ${i.name}${c?` / ${c.name}`:``} / BOT: ${s.name}${l?` / ${l.name}`:``}`}),e.pot=0,e.playerBet=0,e.botBet=0,e}function ge(e,n){if(e.gameType!==`niu-niu`||e.street!==`wager`)return e;let r=Math.min(e.playerStack,e.botStack),i=n===void 0?Math.min(10,r):Number(n);if(!Number.isSafeInteger(i)||i<1||i>r)return e.message=`賭け金は1～${r}の整数で指定してください。`,e;x(e,`player`,i),x(e,`bot`,i);for(let t=0;t<5;t++)e.playerHand.push(e.deck.pop()),e.botHand.push(e.deck.pop());e.playerEvaluation=t(e.playerHand),e.botEvaluation=t(e.botHand);let a=o(e.playerEvaluation,e.botEvaluation)>0?`player`:`bot`;return e[`${a}Stack`]+=e.pot,Object.assign(e,{street:`showdown`,winner:a,showBotCards:!0,pot:0,playerBet:0,botBet:0,toCall:0,toAct:null,message:`${a===`player`?`YOU WIN`:`BANKER WINS`}! ${e.playerEvaluation.name} / ${e.botEvaluation.name}・賭け金${i}・配当1:1`}),e}function D(e,t,n){return e.gameType===`niu-niu`?t===`call`?ge(e,n):e:O(e,`player`,t,n)}function O(e,t,n,r){if(![`check`,`call`,`raise`,`fold`].includes(n)||i(e)||c(e)||e.toAct!==t)return e;let a=Math.max(0,e[`${y(t)}Bet`]-e[`${t}Bet`]);if(n===`fold`){if(e[`${t}Stack`]===0)return e;let n=y(t);return e[`${n}Stack`]+=e.pot,Object.assign(e,{pot:0,winner:n,street:`folded`,toAct:null,toCall:0,playerBet:0,botBet:0,bringInPending:null,showBotCards:!1,message:`${t===`player`?`YOU`:`BOT`} folded.`}),e}if(n===`raise`)return v(e,t,r)?(e.bringInPending=null,e.toAct===`bot`&&k(e),e):e;if(n===`check`&&(a>0||e.bringInPending))return e;if(n===`call`){if(a===0&&e.bringInPending!==t)return e;x(e,t,a),e.bringInPending=null}return e.acted[t]=!0,e.message=`${t===`player`?`YOU`:`BOT`} ${n===`call`?`called ${a}`:`checked`}.`,C(e)?pe(e):w(e,y(t))}function k(e){if(e.toAct!==`bot`||i(e)||c(e)||e.gameType===`niu-niu`)return e;let t=_(e,`bot`),n=e.botHand,r;if(e.gameType===`badugi`){let e=p(n);r=e.category*20+(14+e.values[0])}else if(b(e)){let e=n.map(e=>d(e,!0));r=35+new Set(e.filter(e=>e<=8)).size*10-e.filter(e=>e>10).length*3}else{let t=new Map;for(let e of n)t.set(d(e),(t.get(d(e))??0)+1);r=n.length>=5?30+a(n).category*10:35+(Math.max(...t.values())-1)*20+Math.max(...n.map(e=>d(e))),e.gameType===`stud-hi-lo`&&(r+=new Set(n.filter(e=>d(e,!0)<=8).map(e=>d(e,!0))).size*3)}return e.playerStack===0||e.botStack===0?O(e,`bot`,t.call>0?`call`:`check`):r>=80&&Math.random()<.35&&t.canRaise?O(e,`bot`,`raise`):e.bringInPending===`bot`?O(e,`bot`,`call`):t.call>0?r<35&&t.call>e.pot*.5&&Math.random()<.5?O(e,`bot`,`fold`):O(e,`bot`,`call`):O(e,`bot`,`check`)}function _e(){return{deck:[],playerHand:[],botHand:[],board:[],playerStack:1e3,botStack:1e3,pot:0,toCall:0,dealer:0,toAct:null,street:`idle`,playerEvaluation:null,botEvaluation:null,winner:null,showBotCards:!1,playerBet:0,botBet:0,acted:{player:!1,bot:!1},raisesThisStreet:0,gameType:`holdem`,drawRound:0,selectedDiscardIndexes:[],message:`New Game を押してください。`}}function A(e){return Math.max(e.playerBet,e.botBet)}function j(e){e.toCall=Math.max(0,e.botBet-e.playerBet)}function M(e,t){return Math.floor(t/2)+(e.dealer===1?t%2:0)}function N(e,t,n){if(n<=0)return 0;if(t===`player`){let t=Math.min(n,e.playerStack);return e.playerStack-=t,e.playerBet+=t,e.pot+=t,t}let r=Math.min(n,e.botStack);return e.botStack-=r,e.botBet+=r,e.pot+=r,r}function P(e){return e.gameType!==`2-7-triple-draw`||[`preflop`,`bet1`,`bet2`,`bet3`].includes(e.street)}function ve(e){let t=[`preflop`,`bet1`].includes(e.street)?10:20,n=e.street===`preflop`?3:4,r=Math.max(0,e.botBet-e.playerBet);return{unit:t,cap:n,canRaise:e.gameType===`2-7-triple-draw`&&P(e)&&e.toAct===`player`&&e.playerStack>r&&e.botStack>0&&e.raisesThisStreet<n&&e.raiseLockedFor!==`player`}}function ye(e,t){let n=t===`player`?`bot`:`player`,{unit:r,cap:i}=ve(e),a=A(e),o=a-e[`${t}Bet`];if(e.raisesThisStreet>=i||e.raiseLockedFor===t||e[`${t}Stack`]<=o||e[`${n}Stack`]<=0)return!1;let s=N(e,t,Math.min(o+r,e[`${t}Stack`])),c=e[`${t}Bet`]-a;return e.raiseLockedFor=c<r/2&&e.acted[n]?n:null,c>=r/2&&(e.raisesThisStreet+=1),e.acted[t]=!0,e.acted[n]=!1,e.toAct=n,j(e),e.message=`${t===`player`?`YOU`:`BOT`} bet/raised ${s}.`,!0}function F(e,t,n){let r=e[`${t}Hand`];e.discardPile??=[];for(let t of n)e.discardPile.push(r[t]),r[t]=e.deck.pop();let i=e.drawHistory?.at(-1);i&&(i[t]=n.length,i.order.push(t))}function I(e,t){if(e.street=`draw${t}`,e.drawRound=t,e.selectedDiscardIndexes=[],e.toAct=`player`,e.drawHistory??=[],e.drawHistory.push({round:t,player:null,bot:null,order:[]}),e.botDrawDone=!1,e.dealer===0){let t=L(e.botHand);e.deck.length>=t.length&&(F(e,`bot`,t),e.botDrawDone=!0)}return e.message=`Draw ${t}：交換するカードを選んでください（0枚も可）。${e.botDrawDone?` BOTは${e.drawHistory.at(-1).bot}枚交換。`:``}`,e}function L(t){let n=e=>{let t=e.slice(0,-1);return{A:14,K:13,Q:12,J:11}[t]??Number(t)};if(e(t).category===8&&Math.max(...t.map(n))<=9)return[];let r=new Set,i=[];for(let e of t.map((e,t)=>t).sort((e,r)=>n(t[e])-n(t[r]))){let a=n(t[e]);a<=8&&!r.has(a)?r.add(a):i.push(e)}return i.length===0&&i.push(t.reduce((e,r,i)=>n(r)>n(t[e])?i:e,0)),i}function be(t){if(!P(t))return t;let n=Math.max(0,t.playerBet-t.botBet);if(t.playerStack===0||t.botStack===0)return n>0?J(t,n):Y(t);let r=e(t.botHand),i=Math.max(...r.cards.map(e=>{let t=e.slice(0,-1);return{A:14,K:13,Q:12,J:11}[t]??Number(t)})),a=r.category===8,o=t.street===`preflop`?3:3-t.drawRound,s=5-L(t.botHand).length,c=a?100-(i-7)*9:o>0?20+s*10:r.category*5;return n>0?c>=80&&Math.random()<.35&&q(t,A(t))?t:t.street===`preflop`||c>=45||n<=t.pot*.15?J(t,n):H(t):c>=75&&Math.random()<.45&&q(t,A(t))?t:Y(t)}function R(e){return e.acted.player===!0&&e.acted.bot===!0&&(e.playerBet===e.botBet||e.playerStack===0||e.botStack===0)}function z(e){e.playerBet=0,e.botBet=0,e.toCall=0,e.acted={player:!1,bot:!1},e.raisesThisStreet=0,e.gameType===`2-7-triple-draw`||(e.lastFullRaise=10),e.raiseLockedFor=null}function B(e){if(z(e),e.playerStack===0||e.botStack===0)return e.acted={player:!0,bot:!0},V(e);e.dealer===0?(e.toAct=`bot`,X(e)):(e.toAct=`player`,j(e))}function V(e){if(!R(e))return e;let t=Math.min(e.playerBet,e.botBet);for(let n of[`player`,`bot`]){let r=e[`${n}Bet`]-t;e[`${n}Stack`]+=r,e.pot-=r,e[`${n}Bet`]=t}return e.toCall=0,e.gameType===`2-7-triple-draw`?e.street===`preflop`?I(e,1):e.street===`bet1`?I(e,2):e.street===`bet2`?I(e,3):e.street===`bet3`?Oe(e):e:e.street===`preflop`?Ce(e):e.street===`flop`?we(e):e.street===`turn`?Te(e):e.street===`river`?Oe(e):e}function H(e){return z(e),e.winner=`player`,e.playerStack+=e.pot,e.pot=0,e.toCall=0,e.street=`folded`,e.showBotCards=!1,e.toAct=null,e.message=`BOT folded. あなたの勝ちです。`,e}function xe(e,t=`holdem`){if(!n[t])return e.message=`未対応のゲームです。`,e;if(h(t))return se(e,t);if(![`idle`,`showdown`,`folded`].includes(e.street))return e;if(e.playerStack<=0||e.botStack<=0)return e.message=`対戦終了です。Restart Matchで新しい対戦を開始できます。`,e;e.gameType=t,t!==`2-7-triple-draw`&&(e.lastFullRaise=10,e.raiseLockedFor=null),e.bringInPending=null,e.drawRound=0,e.selectedDiscardIndexes=[],t===`2-7-triple-draw`&&(e.discardPile=[],e.drawHistory=[],e.botDrawDone=!1,e.raiseLockedFor=null),e.dealer=+(e.dealer===0),e.winner=null,e.playerEvaluation=null,e.botEvaluation=null,`playerLow`in e&&(e.playerLow=null),`botLow`in e&&(e.botLow=null),e.showBotCards=!1,e.board=[],e.pot=0,e.toCall=0,e.playerBet=0,e.botBet=0,e.acted={player:!1,bot:!1},e.raisesThisStreet=0,e.deck=ee(g());let r=t===`5card-omaha`||t===`5card-omaha-hi-lo`||t===`2-7-triple-draw`?5:2;e.playerHand=[],e.botHand=[];for(let t=0;t<r;t++)e.playerHand.push(e.deck.pop());for(let t=0;t<r;t++)e.botHand.push(e.deck.pop());if(e.dealer===0?(N(e,`player`,5),N(e,`bot`,10),e.toAct=`player`):(N(e,`bot`,5),N(e,`player`,10),e.toAct=`bot`),e.street=`preflop`,j(e),e.playerStack===0||e.botStack===0){if(e.acted.player=e.playerStack===0,e.acted.bot=e.botStack===0,!(e.playerStack===0&&e.playerBet>e.botBet||e.botStack===0&&e.botBet>e.playerBet))return e.acted={player:!0,bot:!0},V(e);e.toAct=e.playerStack===0?`bot`:`player`}return e.message=`カードを配りました。`,e.toAct===`bot`?X(e):e.message=`カードを配りました。Call ${e.toCall} / Raise / Fold を選んでください。`,e}function Se(e,t=e.gameType){return!n[t]||![`idle`,`showdown`,`folded`].includes(e.street)?e:(Object.assign(e,_e()),xe(e,t))}function Ce(e){return e.gameType===`2-7-triple-draw`||e.street!==`preflop`?e:(e.deck.pop(),e.board.push(e.deck.pop(),e.deck.pop(),e.deck.pop()),e.street=`flop`,e.message=`Flopへ進みました。`,B(e),e)}function we(e){return e.gameType===`2-7-triple-draw`||e.street!==`flop`?e:(e.deck.pop(),e.board.push(e.deck.pop()),e.street=`turn`,e.message=`Turnへ進みました。`,B(e),e)}function Te(e){return e.gameType===`2-7-triple-draw`||e.street!==`turn`?e:(e.deck.pop(),e.board.push(e.deck.pop()),e.street=`river`,e.message=`Riverへ進みました。`,B(e),e)}function U(e,t){let n=[];function r(i,a){if(a.length===t){n.push([...a]);return}for(let t=i;t<e.length;t++)a.push(e[t]),r(t+1,a),a.pop()}return r(0,[]),n}function W(e,t){let n=U(e,2),r=U(t,3),i=null;for(let e of n)for(let t of r){let n=a([...e,...t]);(i===null||o(n,i)>0)&&(i=n)}return i}function Ee(e,t){let n=U(e,2),r=U(t,3),i=null;for(let e of n)for(let t of r){let n=[...e,...t].map(e=>{let t=e.slice(0,-1);return t===`A`?1:t===`K`?13:t===`Q`?12:t===`J`?11:Number(t)}),r=[...new Set(n)];if(r.length!==5||r.some(e=>e>8))continue;let a=[...r].sort((e,t)=>t-e);(i===null||De(a,i)<0)&&(i=a)}return i}function De(e,t){if(!e&&!t)return 0;if(!e)return 1;if(!t)return-1;for(let n=0;n<Math.min(e.length,t.length);n++){if(e[n]<t[n])return-1;if(e[n]>t[n])return 1}return 0}function Oe(t){if(h(t.gameType))return E(t);let n=t.gameType===`2-7-triple-draw`||t.gameType===`2-7 Triple Draw`;if(!n&&t.street!==`river`||n&&t.street!==`bet3`)return t;if(n){if(!R(t)||t.playerBet!==t.botBet)return t;if(e(t.playerHand),e(t.botHand),new Set([...t.playerHand,...t.botHand]).size!==10)throw Error(`Duplicate cards across showdown hands.`)}if(t.showBotCards=!0,t.street=`showdown`,t.toAct=null,t.toCall=0,n){t.playerEvaluation=e(t.playerHand),t.botEvaluation=e(t.botHand);let n=l(t.playerEvaluation,t.botEvaluation);if(n<0)t.winner=`player`,t.playerStack+=t.pot,t.message=`YOU WIN! ${t.playerEvaluation.name} で勝利しました。`;else if(n>0)t.winner=`bot`,t.botStack+=t.pot,t.message=`BOT WINS! ${t.botEvaluation.name} でBOTの勝利です。`;else{t.winner=`tie`;let e=M(t,t.pot),n=t.pot-e;t.playerStack+=e,t.botStack+=n,t.message=`TIE! 両者とも ${t.playerEvaluation.name} です。`}return t.pot=0,t.playerBet=0,t.botBet=0,t}let r=t.gameType===`5card-omaha`||t.gameType===`5-card-omaha`||t.gameType===`5 Card Omaha`,i=t.gameType===`5card-omaha-hi-lo`||t.gameType===`5-card-omaha-hi-lo`||t.gameType===`5 Card Omaha Hi/Lo`||t.gameType===`5 Card Omaha Hi-Lo`||t.gameType===`5 Card Omaha Hi/Lo (8 or better)`;if(!r&&!i){let e=[...t.playerHand,...t.board],n=[...t.botHand,...t.board];t.playerEvaluation=a(e),t.botEvaluation=a(n);let r=o(t.playerEvaluation,t.botEvaluation);if(r>0)t.winner=`player`,t.playerStack+=t.pot,t.message=`YOU WIN! ${t.playerEvaluation.name} で勝利しました。`;else if(r<0)t.winner=`bot`,t.botStack+=t.pot,t.message=`BOT WINS! ${t.botEvaluation.name} でBOTの勝利です。`;else{t.winner=`tie`;let e=M(t,t.pot),n=t.pot-e;t.playerStack+=e,t.botStack+=n,t.message=`TIE! 両者とも ${t.playerEvaluation.name} です。`}return t.pot=0,t.playerBet=0,t.botBet=0,t}if(r&&!i){t.playerEvaluation=W(t.playerHand,t.board),t.botEvaluation=W(t.botHand,t.board);let e=o(t.playerEvaluation,t.botEvaluation);if(e>0)t.winner=`player`,t.playerStack+=t.pot,t.message=`YOU WIN! ${t.playerEvaluation.name} で勝利しました。`;else if(e<0)t.winner=`bot`,t.botStack+=t.pot,t.message=`BOT WINS! ${t.botEvaluation.name} でBOTの勝利です。`;else{t.winner=`tie`;let e=M(t,t.pot),n=t.pot-e;t.playerStack+=e,t.botStack+=n,t.message=`TIE! 両者とも ${t.playerEvaluation.name} です。`}return t.pot=0,t.playerBet=0,t.botBet=0,t}t.playerEvaluation=W(t.playerHand,t.board),t.botEvaluation=W(t.botHand,t.board);let s=Ee(t.playerHand,t.board),c=Ee(t.botHand,t.board);t.playerLow=s,t.botLow=c;let u=o(t.playerEvaluation,t.botEvaluation),d=0;if(s&&!c)d=1;else if(!s&&c)d=-1;else if(s&&c){let e=De(s,c);d=e<0?1:e>0?-1:0}if(!s&&!c){if(u>0)t.winner=`player`,t.playerStack+=t.pot,t.message=`YOU WIN! HIGH: ${t.playerEvaluation.name} / LOWなし`;else if(u<0)t.winner=`bot`,t.botStack+=t.pot,t.message=`BOT WINS! HIGH: ${t.botEvaluation.name} / LOWなし`;else{t.winner=`tie`;let e=M(t,t.pot),n=t.pot-e;t.playerStack+=e,t.botStack+=n,t.message=`TIE! HIGH: ${t.playerEvaluation.name} / LOWなし`}return t.pot=0,t.playerBet=0,t.botBet=0,t}let f=Math.floor(t.pot/2),p=t.pot-f;if(u===0&&d===0){let e=M(t,t.pot);t.playerStack+=e,t.botStack+=t.pot-e}else{if(u>0)t.playerStack+=p;else if(u<0)t.botStack+=p;else{let e=M(t,p),n=p-e;t.playerStack+=e,t.botStack+=n}if(d>0)t.playerStack+=f;else if(d<0)t.botStack+=f;else{let e=M(t,f),n=f-e;t.playerStack+=e,t.botStack+=n}}let m=s?s.join(`-`):`なし`,g=c?c.join(`-`):`なし`;return!s&&!c?u>0?(t.winner=`player`,t.message=`YOU WIN! HIGH: ${t.playerEvaluation.name} / LOWなし`):u<0?(t.winner=`bot`,t.message=`BOT WINS! HIGH: ${t.botEvaluation.name} / LOWなし`):(t.winner=`split`,t.message=`TIE! HIGH: ${t.playerEvaluation.name} / LOWなし`):u>0&&d>0?(t.winner=`player`,t.message=`YOU SCOOP! HIGH: ${t.playerEvaluation.name} / LOW: ${m}`):u<0&&d<0?(t.winner=`bot`,t.message=`BOT SCOOP! HIGH: ${t.botEvaluation.name} / LOW: ${g}`):u===0&&d===0?(t.winner=`tie`,t.message=`TIE! HIGH: ${t.playerEvaluation.name} / LOW: ${m}`):(t.winner=`split`,t.message=`SPLIT POT! YOU LOW: ${m} / BOT LOW: ${g}`),t.pot=0,t.playerBet=0,t.botBet=0,t}function ke(e){return h(e.gameType)?D(e,`fold`):!P(e)||e.toAct!==`player`||e.playerStack===0||e.street===`idle`||e.street===`showdown`||e.street===`folded`?e:(z(e),e.winner=`bot`,e.botStack+=e.pot,e.pot=0,e.toCall=0,e.street=`folded`,e.showBotCards=!1,e.toAct=null,e.message=`YOU folded. BOTの勝ちです。`,e)}function Ae(e){if(h(e.gameType))return ue(e);if(e.gameType!==`2-7-triple-draw`||e.street!==`draw1`&&e.street!==`draw2`&&e.street!==`draw3`||e.toAct!==`player`)return e;Array.isArray(e.selectedDiscardIndexes)||(e.selectedDiscardIndexes=[]);let t=[...new Set(e.selectedDiscardIndexes)].filter(e=>Number.isInteger(e)&&e>=0&&e<5).sort((e,t)=>t-e),n=e.botDrawDone?[]:L(e.botHand);return e.deck.length<t.length+n.length?(e.message=`デッキ残数が不足しているため交換できません。`,e):(e.dealer===0&&!e.botDrawDone&&F(e,`bot`,n),F(e,`player`,t),e.dealer===1&&!e.botDrawDone&&F(e,`bot`,n),e.botDrawDone=!0,e.selectedDiscardIndexes=[],e.street===`draw1`?e.street=`bet1`:e.street===`draw2`?e.street=`bet2`:e.street===`draw3`&&(e.street=`bet3`),z(e),e.message=`YOU drew ${t.length}. BOT drew ${e.drawHistory?.at(-1)?.bot??n.length}.`,e.playerStack===0||e.botStack===0?(e.acted={player:!0,bot:!0},V(e)):(e.toAct=e.dealer===0?`bot`:`player`,e.toAct===`bot`&&X(e),e))}function je(e){return h(e.gameType)?D(e,`check`):!P(e)||e.street===`idle`||e.street===`showdown`||e.street===`folded`||e.toAct!==`player`?e:(j(e),e.toCall>0?(e.message=`チェックできません。${e.toCall}チップのCallが必要です。`,e):(e.acted.player=!0,e.message=`YOU checked.`,R(e)?V(e):(e.toAct=`bot`,X(e),e)))}function Me(e,t){if(h(e.gameType))return D(e,`call`,t);if(!P(e)||e.street===`idle`||e.street===`showdown`||e.street===`folded`||e.toAct!==`player`)return e;if(j(e),e.toCall<=0)return e.message=`Callする必要はありません。Checkできます。`,e;let n=e.toCall,r=N(e,`player`,n);return j(e),e.acted.player=!0,e.message=`YOU called ${r}.`,R(e)?V(e):(e.toAct=`bot`,X(e),e)}function Ne(e,t){return h(e.gameType)?D(e,`raise`,t):!P(e)||e.playerStack===0||e.botStack===0?e:e.gameType===`2-7-triple-draw`?t!==void 0&&Number(t)!==_(e).defaultTo?(e.message=`Fixed Limit: use the specified bet amount.`,e):(e.toAct===`player`&&ye(e,`player`)&&X(e),e):(v(e,`player`,t)&&X(e),e)}function G(e){return e&&{2:2,3:3,4:4,5:5,6:6,7:7,8:8,9:9,10:10,T:10,J:11,Q:12,K:13,A:14}[e.slice(0,-1)]||0}function K(e){return e?e.slice(-1):``}function Pe(e){if(!e.botHand||e.botHand.length<2)return 0;let t=e.botHand[0],n=e.botHand[1],r=G(t),i=G(n),a=Math.max(r,i),o=Math.min(r,i),s=K(t)===K(n),c=r===i,l=Math.abs(r-i),u=0;return c?(u=48+a*3,a>=12&&(u+=8),Math.min(100,u)):(u+=a*3,u+=o*1.3,a===14&&(u+=10),a===13&&o>=10&&(u+=7),a>=10&&o>=10&&(u+=8),s&&(u+=7),l===1&&(u+=6),l===2&&(u+=3),a<=9&&o<=6&&l>=4&&!s&&(u-=12),Math.max(0,Math.min(100,Math.round(u))))}function Fe(e){let t=[...e.botHand,...e.board];if(t.length<5)return 0;let n=e.gameType===`5card-omaha`||e.gameType===`5card-omaha-hi-lo`?W(e.botHand,e.board):a(t);if(!n)return 0;let r={"High Card":25,"One Pair":45,"Two Pair":65,"Three of a Kind":75,Straight:82,Flush:86,"Full House":92,"Four of a Kind":97,"Straight Flush":99,"Royal Flush":100}[n.name]??25,i=Math.floor(Math.random()*11)-5;return r+=i,Math.max(0,Math.min(100,r))}function Ie(e){return e.street===`preflop`?Pe(e):Fe(e)}function Le(e,t){if(t<=0)return 0;let n=t/Math.max(1,e.pot),r=t/Math.max(1,e.botStack);return n*50+r*100}function q(e,t){return e.gameType===`2-7-triple-draw`?ye(e,`bot`):v(e,`bot`)}function J(e,t){let n=N(e,`bot`,t);return e.acted.bot=!0,e.message=`BOT called ${n}.`,j(e),R(e)?(V(e),e):(e.toAct=`player`,e)}function Y(e){return e.acted.bot=!0,e.message=`BOT checked.`,R(e)?(V(e),e):(e.toAct=`player`,j(e),e.message=`BOT checked. YOUの番です。`,e)}function Re(e,t){return e.street===`preflop`&&e.dealer===1&&e.toAct===`bot`&&e.botBet===5&&e.playerBet===10&&t===5&&e.acted.bot===!1}function ze(e){let t={};for(let n of e.board){let e=K(n);t[e]=(t[e]||0)+1}let n=Object.values(t);return n.length===0?0:Math.max(...n)}function Be(e){let t={};for(let n of e.board){let e=G(n);t[e]=(t[e]||0)+1}let n=Object.values(t);return n.length===0?0:Math.max(...n)}function Ve(e){let t=[...new Set(e.board.map(e=>G(e)))].sort((e,t)=>e-t);if(t.length<3)return!1;for(let e=0;e<=t.length-3;e++)if(t[e+2]-t[e]<=4)return!0;return!1}function He(e){if(e.street===`preflop`)return 0;let t=0,n=ze(e),r=Be(e);return n>=3&&(t+=12),r>=2&&(t+=6),r>=3&&(t+=6),Ve(e)&&(t+=8),e.street===`river`&&(t+=4),t}function Ue(e){return e.street===`preflop`?0:e.street===`flop`?2:e.street===`turn`?5:e.street===`river`?9:0}function We(e){let t=Ie(e),n=He(e),r=Ue(e);return t<75&&(t-=n*.35,t-=r*.4),t>=80&&(t+=n*.12),Math.max(0,Math.min(100,t))}function Ge(e,t){return e.botStack<=0||t/e.botStack>=.3}function Ke(e){return e.street===`preflop`?.08:e.street===`flop`?.12:e.street===`turn`?.09:(e.street,.05)}function X(e){if(h(e.gameType))return k(e);if(e.gameType===`2-7-triple-draw`)return e.toAct===`bot`?be(e):e;if(e.street===`idle`||e.street===`showdown`||e.street===`folded`||e.toAct!==`bot`)return e;let t=A(e),n=Math.max(0,t-e.botBet);if(e.playerStack===0||e.botStack===0)return n>0?J(e,n):Y(e);let r=We(e),i=Math.random();if(Re(e,n))return r>=78&&q(e,t)?(e.message=`BOT has a strong hand and raised.`,e):r>=62&&i<.45&&q(e,t)?(e.message=`BOT raised. Call ${e.toCall} / Raise / Fold を選んでください。`,e):J(e,n);if(n>0){let a=Le(e,n),o=Ge(e,n),s=r-a*.32;return o&&(s-=8),e.street===`river`&&s<70&&(s-=5),s>=82?i<.65&&q(e,t)?(e.message=`BOT raised. Call ${e.toCall} / Raise / Fold を選んでください。`,e):J(e,n):s>=65?i<.25&&q(e,t)?e:J(e,n):s>=48?a<=35||a<=55&&i<.55?J(e,n):H(e):a<=12&&i<.35?J(e,n):i<Ke(e)&&q(e,t)?(e.message=`BOT bluff-raised. Call ${e.toCall} / Raise / Fold を選んでください。`,e):H(e)}return r>=85?i<.78&&q(e,t)?(e.message=`BOT value-bet to ${e.botBet}. Call ${e.toCall} / Raise / Fold を選んでください。`,e):Y(e):r>=68?i<.52&&q(e,t)?(e.message=`BOT bet to ${e.botBet}. Call ${e.toCall} / Raise / Fold を選んでください。`,e):Y(e):r>=48?i<(e.street===`river`?.15:.28)&&q(e,t)?e:Y(e):i<Ke(e)&&q(e,t)?(e.message=`BOT bluff-bet to ${e.botBet}. Call ${e.toCall} / Raise / Fold を選んでください。`,e):Y(e)}var Z=_e();window.state=Z,document.querySelector(`#app`).innerHTML=`

  <main class="app-shell">

    <section class="poker-panel">

      <header class="hero">

        <p class="eyebrow">
          Experimental Mixed Poker Platform
        </p>

        <h1>
          🃏 MIXTABLE Poker
        </h1>
        <div class="game-selector">
  <label for="game-select">Game</label>
 <select id="game-select">
  <option value="holdem">Texas Hold'em</option>
  <option value="5card-omaha">5 Card Omaha</option>
  <option value="5card-omaha-hi-lo">5 Card Omaha Hi/Lo (8 or better)</option>
  <option value="2-7-triple-draw">2-7 Triple Draw</option>
  <option value="razz">Razz</option>
  <option value="razzdugi">Razzdugi</option>
  <option value="badugi">Badugi</option>
  <option value="stud">7 Card Stud</option>
  <option value="stud-hi-lo">7 Card Stud Hi-Lo (8 or better)</option>
  <option value="niu-niu">Niu Niu</option>
</select>
</div>

        <p id="gameHint" class="subtitle">
          Check / Call / Raise / Fold で
          Showdownまで自動進行します。
        </p>

      </header>


      <!-- =========================
           Controls
           ========================= -->

      <section class="controls">

        <button
          id="newGame"
          class="primary-button"
        >
          New Game
        </button>

        <button id="checkButton">
          Check
        </button>

        <button id="callButton">
          Call
        </button>

        <button id="raiseButton">
          Raise
        </button>

        <button id="foldButton">
          Fold
        </button>
        <button id="drawButton">
  Draw
</button>
        <button id="restartMatch" hidden>Restart Match</button>
        <label id="betInputLabel" for="betAmount">Raise to</label>
        <input id="betAmount" type="number" step="1" min="1" inputmode="numeric" aria-label="ベット総額または賭け金" />
        <button id="maxBetButton">Max</button>

      </section>

      <p id="tableRules" class="table-rules"></p>


      <!-- =========================
           Status
           ========================= -->

      <section class="status-grid">

        <div class="status-card">
          <span class="status-label">
            Pot
          </span>

          <strong id="pot">
            0
          </strong>
        </div>


        <div class="status-card">
          <span class="status-label">
            Deck
          </span>

          <strong id="deckCount">
            0
          </strong>
        </div>


        <div class="status-card">
          <span class="status-label">
            Street
          </span>

          <strong id="street">
            idle
          </strong>
        </div>


        <div class="status-card">
          <span class="status-label">
            YOU Stack
          </span>

          <strong id="playerStack">
            1000
          </strong>
        </div>


        <div class="status-card">
          <span class="status-label">
            BOT Stack
          </span>

          <strong id="botStack">
            1000
          </strong>
        </div>


        <div class="status-card">
          <span class="status-label">
            Dealer
          </span>

          <strong id="dealer">
            -
          </strong>
        </div>


        <div class="status-card">
          <span class="status-label">
            SB
          </span>

          <strong id="smallBlind">
            -
          </strong>
        </div>


        <div class="status-card">
          <span class="status-label">
            BB
          </span>

          <strong id="bigBlind">
            -
          </strong>
        </div>


        <div class="status-card">
          <span class="status-label">
            To Act
          </span>

          <strong id="toAct">
            -
          </strong>
        </div>


        <div class="status-card">
          <span class="status-label">
            To Call
          </span>

          <strong id="toCall">
            0
          </strong>
        </div>

      </section>


      <!-- =========================
           Table
           ========================= -->

      <section id="tableArea" class="table-area">


        <!-- BOT -->

        <div class="hand-section">

          <h2>
            BOT
          </h2>

          <div
            id="botHand"
            class="cards"
          >
            <span class="placeholder">
              No cards
            </span>
          </div>

          <p
            id="botResult"
            class="hand-result"
          >
            BOT: -
          </p>

        </div>


        <!-- BOARD -->

        <div id="boardSection" class="board-section">

          <h2>
            Board
          </h2>

          <div
            id="board"
            class="cards"
          >
            <span class="placeholder">
              No cards
            </span>
          </div>

        </div>


        <!-- YOU -->

        <div class="hand-section">

          <h2>
            YOU
          </h2>

          <div
            id="playerHand"
            class="cards"
          >
            <span class="placeholder">
              No cards
            </span>
          </div>

          <p
            id="playerResult"
            class="hand-result"
          >
            YOU: -
          </p>

        </div>

      </section>


      <!-- =========================
           Result
           ========================= -->

      <section class="result-section">

        <h2>
          Result
        </h2>

        <p
          id="winnerResult"
          class="winner-result"
        >
        </p>

      </section>


      <!-- =========================
           Message
           ========================= -->

      <p
        id="message"
        class="message"
      ></p>


    </section>

  </main>
`;function qe(e){return e.endsWith(`♥`)||e.endsWith(`♦`)}function Je(){if(Z.gameType===`niu-niu`)return;let e=Number(document.getElementById(`betAmount`).value);if(!Number.isSafeInteger(e))return;let t=Z.bringInPending===`player`?`Complete`:Math.max(Z.playerBet,Z.botBet)===0?`Bet`:`Raise`;document.getElementById(`raiseButton`).textContent=e===Z.playerBet+Z.playerStack?`All-in ${Z.playerStack}`:`${t} ${e}`}function Ye(e,t=!1,n=null,r=!1,i=!1){if(t)return`
      <div class="playing-card card-back">
        ?
      </div>
    `;let a=r&&n!==null&&Z.selectedDiscardIndexes.includes(n),o=a?` discard-selected`:``,s=r&&n!==null?`data-discard-index="${n}" type="button" aria-pressed="${a}" aria-label="${e} 交換カード"`:``,c=r?`button`:`div`;return`
    <${c}
      class="playing-card ${qe(e)?`red-card`:``}${o}${i?` exposed-card`:``}"
      ${i?`title="公開カード"`:``}
      ${s}
    >
      ${e}
    </${c}>
  `}function Q(e,t,n=!1,i=!1){let a=document.getElementById(e);if(!t||t.length===0){a.innerHTML=`
      <span class="placeholder">
        No cards
      </span>
    `;return}a.innerHTML=t.map((e,t)=>Ye(e,Array.isArray(n)?n.includes(t):n,t,i,r(Z.gameType)&&t>=2&&t<=5)).join(``)}function Xe(e){return{"High Card":`ハイカード`,"One Pair":`ワンペア`,"Two Pair":`ツーペア`,"Three of a Kind":`スリーカード`,Straight:`ストレート`,Flush:`フラッシュ`,"Full House":`フルハウス`,"Four of a Kind":`フォーカード`,"Straight Flush":`ストレートフラッシュ`,"Royal Flush":`ロイヤルフラッシュ`}[e]||e}function Ze(){return Z.street!==`idle`}function Qe(){return Ze()?Z.dealer===0?`YOU`:`BOT`:`-`}function $e(){return r(Z.gameType)||Z.gameType===`niu-niu`||!Ze()?`-`:Z.dealer===0?`YOU`:`BOT`}function et(){return r(Z.gameType)||Z.gameType===`niu-niu`||!Ze()?`-`:Z.dealer===0?`BOT`:`YOU`}function tt(){return Z.street===`idle`||Z.street===`showdown`||Z.street===`folded`?`-`:Z.toAct===`player`?`YOU`:Z.toAct===`bot`?`BOT`:`-`}function nt(){return Z.street!==`showdown`&&Z.street!==`folded`?``:Z.winner===`player`?`🏆 あなたの勝ち！`:Z.winner===`bot`?`🤖 BOTの勝ち！`:Z.winner===`tie`?`🤝 引き分け！`:Z.winner===`split`?`🤝 ポット分割！`:``}function rt(){return{idle:`idle`,preflop:`preflop`,flop:`flop`,turn:`turn`,river:`river`,showdown:`showdown`,folded:`folded`}[Z.street]||Z.street}function $(){let e=n[Z.gameType]?.family===`board`;document.getElementById(`boardSection`).hidden=!e,document.getElementById(`tableArea`).className=`table-area${e?``:` private-table`}`,document.getElementById(`pot`).textContent=Z.pot,document.getElementById(`deckCount`).textContent=Z.deck.length,document.getElementById(`street`).textContent=rt(),document.getElementById(`playerStack`).textContent=Z.playerStack,document.getElementById(`botStack`).textContent=Z.botStack,document.getElementById(`dealer`).textContent=Qe(),document.getElementById(`smallBlind`).textContent=$e(),document.getElementById(`bigBlind`).textContent=et(),document.getElementById(`toAct`).textContent=tt(),document.getElementById(`toCall`).textContent=Z.toCall,document.getElementById(`message`).textContent=Z.message,Q(`playerHand`,Z.playerHand,!1,c(Z)&&Z.toAct===`player`),Q(`botHand`,Z.botHand,Z.showBotCards?!1:!r(Z.gameType)||[0,1,6]),Q(`board`,Z.board),document.getElementById(`playerResult`).textContent=Z.playerEvaluation?`YOU: ${Xe(Z.playerEvaluation.name)}`+(Z.gameType===`5card-omaha-hi-lo`?` / LOW: ${Z.playerLow?.join(`-`)??`なし`}`:``)+([`stud-hi-lo`,`razzdugi`].includes(Z.gameType)?` / ${Z.playerSecondary?.name??`LOWなし`}`:``):`YOU: -`,document.getElementById(`botResult`).textContent=Z.botEvaluation?`BOT: ${Xe(Z.botEvaluation.name)}`+(Z.gameType===`5card-omaha-hi-lo`?` / LOW: ${Z.botLow?.join(`-`)??`なし`}`:``)+([`stud-hi-lo`,`razzdugi`].includes(Z.gameType)?` / ${Z.botSecondary?.name??`LOWなし`}`:``):`BOT: -`,document.getElementById(`winnerResult`).textContent=nt();let t=Z.street===`idle`||Z.street===`showdown`||Z.street===`folded`,i=Z.toAct===`player`;Z.gameType;let a=c(Z),o=Z.gameType===`niu-niu`;document.getElementById(`gameHint`).textContent=o?`配牌前に賭け金を指定し、Deal & CompareでBankerと勝負します。配当1:1。`:r(Z.gameType)?`AnteとBring-inから開始。金色の枠は公開カード。7thのベット後にShowdownします。`:`Check / Call / Raise / Foldで自動進行。ドローではカードを選び、0枚交換も選べます。`;let s=Z.bringInPending===`player`,l=a;document.getElementById(`drawButton`).disabled=!a||!i,document.getElementById(`drawButton`).textContent=a?Z.selectedDiscardIndexes.length===0?`Stand Pat (0)`:`Draw (${Z.selectedDiscardIndexes.length})`:`Draw`;let u=_(Z),d=document.getElementById(`betAmount`),p=o?Math.min(Z.playerStack,Z.botStack):u.maxTo;d.min=String(o?1:Math.min(u.minTo,p)),d.max=String(p),d.value=String(o?Math.min(10,p):u.defaultTo),d.disabled=t||a||!i||!o&&!u.canRaise,document.getElementById(`betInputLabel`).textContent=o?`Wager (1–${p})`:`Bet to (${d.min}–${p})`,document.getElementById(`maxBetButton`).disabled=d.disabled,document.getElementById(`tableRules`).textContent=f(t&&document.getElementById(`game-select`).value||Z.gameType)+(Z.bringIn?` Bring-in: ${Z.bringIn===`player`?`YOU`:`BOT`}。公開カードは金色の枠。`:``),document.getElementById(`callButton`).textContent=o?`Deal & Compare`:s?`Bring-in 5`:`Call ${Math.min(Z.toCall,Z.playerStack)}`,document.getElementById(`raiseButton`).textContent=s?`Complete 10`:u.defaultTo===Z.playerBet+Z.playerStack?`All-in ${Z.playerStack}`:`${Math.max(Z.playerBet,Z.botBet)===0?`Bet`:`Raise`} ${u.defaultTo}`;let m=Z.playerStack<=0||Z.botStack<=0;document.getElementById(`game-select`).disabled=!t,document.getElementById(`restartMatch`).hidden=!m||!t,document.getElementById(`restartMatch`).disabled=!t,document.getElementById(`newGame`).disabled=m||!(Z.street===`idle`||Z.street===`showdown`||Z.street===`folded`),document.getElementById(`checkButton`).disabled=t||l||o||s||!i||Z.toCall>0,document.getElementById(`callButton`).disabled=t||l||!i||!o&&!s&&Z.toCall<=0||Z.playerStack<=0,document.getElementById(`raiseButton`).disabled=t||l||Z.botStack<=0||!u.canRaise||o||!i||Z.playerStack<=0||Z.playerStack<=Z.toCall,document.getElementById(`foldButton`).disabled=t||a||o||!i}document.getElementById(`newGame`).addEventListener(`click`,()=>{let e=document.getElementById(`game-select`).value;xe(Z,e),$()}),document.getElementById(`restartMatch`).addEventListener(`click`,()=>{Se(Z,document.getElementById(`game-select`).value),$()}),document.getElementById(`checkButton`).addEventListener(`click`,()=>{je(Z),$()}),document.getElementById(`callButton`).addEventListener(`click`,()=>{Me(Z,Z.gameType===`niu-niu`?Number(document.getElementById(`betAmount`).value):void 0),$()}),document.getElementById(`raiseButton`).addEventListener(`click`,()=>{Ne(Z,Number(document.getElementById(`betAmount`).value)),$()}),document.getElementById(`foldButton`).addEventListener(`click`,()=>{ke(Z),$()}),document.getElementById(`drawButton`).addEventListener(`click`,()=>{Ae(Z),$()}),$(),document.getElementById(`maxBetButton`).addEventListener(`click`,()=>{let e=document.getElementById(`betAmount`);e.value=e.max,Je(),e.focus?.()}),document.getElementById(`betAmount`).addEventListener(`input`,Je);var it=document.getElementById(`game-select`);it&&it.addEventListener(`change`,()=>$()),document.addEventListener(`click`,e=>{let t=e.target.closest(`[data-discard-index]`);if(!t||![`2-7-triple-draw`,`badugi`].includes(Z.gameType)||![`draw1`,`draw2`,`draw3`].includes(Z.street)||Z.toAct!==`player`)return;let n=Number(t.dataset.discardIndex);Array.isArray(Z.selectedDiscardIndexes)||(Z.selectedDiscardIndexes=[]);let r=Z.selectedDiscardIndexes.indexOf(n);r===-1?Z.selectedDiscardIndexes.push(n):Z.selectedDiscardIndexes.splice(r,1),$(),document.querySelector(`[data-discard-index="${n}"]`)?.focus?.()});