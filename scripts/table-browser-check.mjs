import assert from 'node:assert/strict';
import { GAME_RULES } from '../src/gameRules.js';
export async function runTableChecks({client,click,check,screenshot,url,delay}) {
  const ev=code=>client.evaluate(code),state=()=>ev('JSON.parse(JSON.stringify(window.tableState))');
  async function waitReady() {
    for(let n=0;n<200;n++){const s=await state();if(['showdown','folded','match-over'].includes(s.street)||s.turn===0)return s;await delay(30);}
    throw new Error('BOT timeout');
  }
  async function fresh(type='holdem') {
    await client.send('Page.navigate',{url});
    for(let n=0;n<100;n++){if(await ev('!!window.tableState'))break;await delay(30);}
    await ev(`localStorage.setItem('mixtable-settings',JSON.stringify({animation:false}))`);
    await client.send('Page.reload');
    for(let n=0;n<100;n++){if(await ev('!!window.tableState'))break;await delay(30);}
    await ev(`document.querySelector('#game-select').value=${JSON.stringify(type)}`);await click('#newGame');return waitReady();
  }
  async function play(drawCount=0) {
    const trace=[];
    for(let n=0;n<150;n++) {
      const s=await waitReady();trace.push(s.street);
      if(['showdown','folded','match-over'].includes(s.street))return {s,trace};
      if(s.street.startsWith('draw')){for(let i=0;i<Math.min(drawCount,s.seats[0].hand.length);i++)await click(`[data-discard-index="${i}"]`);await click('#drawButton');}
      else {
        const id=await ev(`!document.querySelector('#callButton').hidden?'callButton':'checkButton'`);await click(`#${id}`);
      }
    }
    throw new Error('Hand did not finish');
  }
  async function verifyShowdown(s, type) {
    assert.equal(s.gameType, type);
    assert.equal(s.street, 'showdown');
    assert.equal(s.pot, 0);
    assert.ok(s.settledPot > 0);
    assert.equal(s.awards.reduce((total, award) => total + award.amount, 0), s.settledPot);
    const winners = [...new Set(s.awards.map(award => award.seat))].sort();
    assert.deepEqual(await ev('Array.from(document.querySelectorAll("[data-seat].winner"), el => Number(el.dataset.seat)).sort()'), winners);
    for (const seat of s.seats) {
      const payout = s.awards.filter(award => award.seat === seat.id).reduce((total, award) => total + award.amount, 0);
      assert.equal(seat.payout, payout);
      assert.equal(seat.stack, s.startStacks[seat.id] - seat.contribution + payout);
    }
    assert.equal(s.seats.reduce((total, seat) => total + seat.stack, 0), 6000);
    assert.equal(await ev('document.querySelectorAll(".card-back").length'), 0);
    await verifyPayoutLayout(type === 'holdem', s);
    if (GAME_RULES[type].family !== 'banker') {
      for (const action of ['check', 'call']) {
        assert.ok(s.events.some(event => event.seat === 0 && event.action === action), action);
      }
      for (const bot of s.seats.slice(1)) {
        assert.ok(s.events.some(event => event.seat === bot.id && event.action), bot.name);
      }
    }
  }
  async function verifyPayoutLayout(sixWayTie, s) {
    const layout = await ev(`(() => {
      const payouts = document.querySelector('#winnerResult');
      const payoutRect = payouts.getBoundingClientRect();
      const cardsRect = document.querySelector('.human .seat-cards').getBoundingClientRect();
      const role = document.querySelector('.human .hand-name');
      const dock = document.querySelector('.action-dock');
      return {
        shown: payoutRect.height > 0,
        overlaps: payoutRect.top < cardsRect.bottom && cardsRect.top < payoutRect.bottom,
        scrolls: payouts.scrollHeight > payouts.clientHeight,
        text: payouts.innerText,
        roleObscured: role && role.getBoundingClientRect().bottom > dock.getBoundingClientRect().top,
      };
    })()`);
    assert.ok(layout.shown, 'payouts must be visible');
    assert.equal(layout.overlaps, false, 'payouts overlap the player cards');
    assert.ok(!layout.roleObscured, 'the action dock overlaps the player hand name');
    assert.equal(layout.text, s.awards.map(award =>
      `${s.seats[award.seat].name} · ${award.part} +${award.amount.toLocaleString('en-US')}`
    ).join('\n'));
    if (sixWayTie) {
      assert.equal(s.awards.length, 6, 'fixture must show a six-way tie');
      assert.equal(layout.scrolls, false, 'all six tied payouts must fit');
    }
  }
  async function boardTripsCheck(){
    await check('Holdem TTT27 synthetic Hand #22: hole cards, best hands, displayed names, winner and Pot 60',async()=>{
      await fresh('holdem');
      await ev(`(()=>{
        const s=window.tableState,all=[...s.deck,...s.discards,...s.board,...s.seats.flatMap(p=>p.hand)];
        const board=['10♣','10♠','10♥','2♥','7♦'];
        const hands=[['A♠','K♣'],['7♣','7♥'],['2♠','2♦'],['Q♣','Q♦'],['10♦','A♥'],['A♦','A♣']];
        Object.assign(s,{gameType:'holdem',handNumber:22,street:'river',board,pot:60,turn:0,pending:[0],raises:0,lastRaise:10,startStacks:Array(6).fill(1000),events:[],awards:[],history:[],discards:[],bringInPending:null});
        s.seats.forEach((p,i)=>Object.assign(p,{inHand:true,folded:false,hand:hands[i],stack:990,contribution:10,bet:0,payout:0,lastActedAt:null,evaluation:null,secondary:null}));
        s.deck=all.filter(c=>!board.includes(c)&&!hands.flat().includes(c));
      })()`);
      await click('#settingsOpen');await click('#setting-animation');await click('[data-close="settingsDialog"]');await click('#checkButton');
      const s=await state();assert.equal(s.street,'showdown');assert.equal(s.pot,0);assert.equal(s.settledPot,60);
      const names=['Three of a Kind','Full House','Full House','Full House','Four of a Kind','Full House'];
      const expected=[[10,14,13],[10,7],[10,2],[10,12],[10,14],[10,14]];
      for(let id=0;id<6;id++){
        const shown=await ev(`(()=>{const seat=document.querySelector('[data-seat="${id}"]');return {cards:[...seat.querySelectorAll('.card')].map(c=>c.getAttribute('aria-label')),hand:seat.querySelector('.hand-name').textContent,winner:seat.classList.contains('winner'),status:seat.querySelector('.seat-status').textContent,stack:seat.querySelector('.stack').textContent}})()`);
        assert.deepEqual(shown.cards,s.seats[id].hand);assert.equal(shown.hand,names[id]);assert.equal(s.seats[id].evaluation.name,names[id]);assert.deepEqual(s.seats[id].evaluation.values,expected[id]);assert.equal(shown.winner,id===4);assert.equal(s.seats[id].payout,id===4?60:0);assert.equal(shown.stack,id===4?'1,050':'990');
        if(id===4)assert.ok(shown.status.includes('WINNER +60'));
      }
      assert.deepEqual(s.awards.map(a=>[a.seat,a.amount]),[[4,60]]);assert.equal(await ev('document.querySelectorAll(".winner").length'),1);
      await screenshot('holdem-ttt27-synthetic-hand22.png');await click('#historyOpen');assert.ok(await ev('document.querySelector("#historyContent").textContent.includes("#22")'));assert.ok(await ev('document.querySelector("#historyContent").textContent.includes("Four of a Kind")'));await click('[data-close="historyDialog"]');
    });
  }
  if(process.argv.includes('--board-trips-only')){await boardTripsCheck();return;}
  await boardTripsCheck();
  const allGames = Object.keys(GAME_RULES);
  if(process.argv.includes('--mobile-all')) {
    await client.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
    for(const type of allGames)await check(`mobile ${type}: visible cards, buttons, showdown, history and settings`,async()=>{
      await fresh(type);
      assert.ok(await ev(`document.documentElement.scrollWidth<=innerWidth`));
      assert.ok(await ev(`Array.from(document.querySelectorAll('.card')).every(c=>{const r=c.getBoundingClientRect();return r.width>=20&&r.left>=0&&r.right<=innerWidth})`),'cards must remain readable and inside viewport');
      const {s}=await play();assert.equal(s.street,'showdown');assert.equal(s.pot,0);assert.equal(s.seats.reduce((sum,p)=>sum+p.stack,0),6000);
      assert.ok(await ev('document.documentElement.scrollWidth <= innerWidth'), 'showdown layout overflows the viewport');
      await verifyPayoutLayout(type === 'holdem', s);
      await click('#historyOpen');assert.ok(await ev(`(()=>{const r=document.querySelector('#historyDialog').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.height<=innerHeight})()`));await click('[data-close="historyDialog"]');
      await click('#settingsOpen');assert.ok(await ev(`(()=>{const r=document.querySelector('#settingsDialog').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.height<=innerHeight})()`));await click('[data-close="settingsDialog"]');
      await screenshot(`release-mobile-${type}.png`);
    });
    return;
  }
  for(const type of allGames) {
    await check(`six seats ${type}: real controls, BOTs, showdown, payout, next hand`,async()=>{
      await fresh(type);assert.equal(await ev('document.querySelectorAll("[data-seat]").length'),6);
      if(['razz','stud','razzdugi','stud-hi-lo'].includes(type)) {
        assert.ok(await ev('document.querySelectorAll(".seat:not(.human) .card-back").length===10'));
        assert.ok(await ev('document.querySelectorAll(".seat:not(.human) .exposed").length>=5'));
      }
      const {s}=await play(type==='2-7-triple-draw'?5:0);
      await verifyShowdown(s, type);
      await screenshot(`table-${type}-showdown.png`);const dealer=s.dealer;
      await click('#newGame');const next=await waitReady();assert.equal(next.handNumber,2);assert.notEqual(next.dealer,dealer);await play();
    });
  }
  await check('2-7 mouse selections 0–5, deselect, three draws and FL hides amount input',async()=>{
    for(let count=0;count<=5;count++) {
      await fresh('2-7-triple-draw');await click('#callButton');let s=await waitReady();assert.equal(s.street,'draw1');
      assert.equal(await ev('document.querySelector("#bettingControls").hidden'),true);
      await click('[data-discard-index="0"]');await click('[data-discard-index="0"]');assert.deepEqual((await state()).selected,[]);
      const before=[...s.seats[0].hand];for(let i=0;i<count;i++)await click(`[data-discard-index="${i}"]`);
      assert.equal(await ev('document.querySelectorAll(".discard-selected").length'),count);await click('#drawButton');s=await waitReady();before.forEach((c,i)=>assert.equal(c===s.seats[0].hand[i],i>=count));
      const result=await play(count);assert.equal(result.s.street,'showdown');for(const st of ['bet1','draw2','bet2','draw3','bet3'])assert.ok(result.trace.includes(st),st);
    }
  });
  await check('Stud bring-in choice precedes other players and can complete to ten',async()=>{
    await fresh('stud');const s=await state();assert.equal(s.bringInPending,0);assert.equal(s.turn,0);
    assert.equal(await ev('document.querySelector("#callButton").textContent'),'Bring-in 5');assert.equal(await ev('document.querySelector("#checkButton").hidden'),true);
    await click('#raiseButton');const fourth=await waitReady();assert.equal(fourth.street,'fourth');assert.equal(fourth.pot,66);assert.ok(fourth.seats.every(p=>p.contribution===11));await play();
  });
  await check('Short BB still requires ten preflop, and PL Pot shortcut uses the real call target',async()=>{
    await fresh('5card-omaha');await play();await click('#settingsOpen');await ev(`document.querySelector('#seatCount').value='3'`);await click('[data-close="settingsDialog"]');await click('#restartMatch');await play();
    await ev('window.tableState.dealer=2;window.tableState.seats[2].stack=3');await click('#newGame');const s=await waitReady();assert.equal(s.turn,0);assert.equal(s.seats[2].role,'BB');assert.equal(s.seats[2].bet,3);
    assert.equal(await ev('document.querySelector("#callButton").textContent'),'Call 10');await click('[data-size="pot"]');assert.equal(await ev('Number(document.querySelector("#betAmount").value)'),28);await click('#raiseButton');await play();
  });
  await check('NL numeric input, slider, presets, Raise and Fold; restart preserves original total',async()=>{
    await fresh();assert.equal(await ev('document.querySelector("#bettingControls").hidden'),false);
    await click('[data-size="pot"]');assert.equal(await ev('document.querySelector("#betAmount").value'),await ev('document.querySelector("#betSlider").value'));
    await click('#raiseButton');await waitReady();await click('#foldButton');
    const {s}=await play();
    assert.deepEqual(s.events.filter(event => event.seat === 0 && ['raise', 'fold'].includes(event.action)).map(event => event.action), ['raise', 'fold']);
    assert.equal(s.seats[0].folded, true);
    assert.equal(s.seats[0].payout, 0);
    assert.equal(s.seats.reduce((a,p)=>a+p.stack,0),6000);
    await click('#restartMatch');await waitReady();assert.equal((await state()).handNumber,1);assert.equal((await state()).seats.length,6);
  });
  await check('Mixed mode rotates, keeps stacks, history and settings work',async()=>{
    await fresh();await play();await click('#mixedToggle');
    await click('#settingsOpen');await ev(`const input=document.querySelector('#handsPerGame');input.value='1';input.dispatchEvent(new Event('change',{bubbles:true}))`);await click('[data-close="settingsDialog"]');
    await click('#newGame');let s=await waitReady();assert.equal(s.gameType,'5card-omaha');assert.equal(s.seats.reduce((a,p)=>a+p.stack,0)+s.pot,6000);await play();
    await click('#historyOpen');assert.ok(await ev('document.querySelector("#historyContent").textContent.includes("Texas Hold")'));assert.ok(await ev('document.querySelectorAll("#historyContent details").length===2'));await click('[data-close="historyDialog"]');
    await click('#settingsOpen');await click('#setting-fourColor');assert.equal(await ev('document.documentElement.classList.contains("four-color")'),true);await click('[data-close="settingsDialog"]');
    await click('#newGame');s=await waitReady();assert.equal(s.gameType,'2-7-triple-draw');await play();
  });
  async function configureMixed(limit) {
    if(!(await state()).mixed)await click('#mixedToggle');
    await click('#settingsOpen');await ev(`const input=document.querySelector('#handsPerGame');input.value=${JSON.stringify(String(limit))};input.dispatchEvent(new Event('change',{bubbles:true}))`);await click('[data-close="settingsDialog"]');
  }
  async function expectPreview(name) {
    assert.ok((await ev('document.querySelector("#rotationInfo").textContent')).endsWith(`NEXT: ${name}`));
  }
  await check('Mixed regression Hand #8 Omaha → advertised 2-7 → actual Hand #9 FL, draws and lowball showdown',async()=>{
    await fresh();await play();await configureMixed(4);
    for(let hand=2;hand<=8;hand++) {
      const previous=await state(),name=hand<=4?"Texas Hold'em":'5 Card Omaha';await expectPreview(name);
      await click('#newGame');const s=await waitReady();assert.equal(s.handNumber,hand);assert.equal(s.gameType,hand<=4?'holdem':'5card-omaha');assert.deepEqual(s.startStacks,previous.seats.map(p=>p.stack));assert.equal(s.dealer,(previous.dealer+1)%6);await play();
    }
    const omaha=await state();assert.equal(omaha.gameType,'5card-omaha');assert.equal(omaha.street,'showdown');assert.equal(omaha.handNumber,8);await expectPreview('2-7 Triple Draw');await screenshot('mixed-omaha-hand8-next-2-7.png');
    await click('#newGame');const draw=await waitReady();assert.equal(draw.gameType,'2-7-triple-draw');assert.equal(draw.handNumber,9);assert.equal(draw.street,'preflop');assert.ok(draw.seats.every(p=>p.hand.length===5));assert.deepEqual(draw.board,[]);assert.deepEqual(draw.startStacks,omaha.seats.map(p=>p.stack));assert.equal(draw.dealer,(omaha.dealer+1)%6);
    assert.ok(await ev('document.querySelector("#stakes").textContent.includes("Fixed Limit")'));assert.equal(await ev('document.querySelector("#bettingControls").hidden'),true);assert.equal(await ev('document.querySelector("#gameName").textContent'),'2-7 Triple Draw');await screenshot('mixed-2-7-hand9-start.png');
    const result=await play();for(const street of ['draw1','bet1','draw2','bet2','draw3','bet3'])assert.ok(result.trace.includes(street));assert.ok(!result.trace.includes('flop'));assert.ok(result.s.seats.every(p=>p.evaluation.values.every(v=>v<0)));
  });
  await check('Mixed full rotation: two hands per game, every NEXT matches deal; wrap, OFF, ON and stack/dealer carryover',async()=>{
    const sequence=[['holdem',"Texas Hold'em",2,'No Limit'],['5card-omaha','5 Card Omaha',5,'Pot Limit'],['2-7-triple-draw','2-7 Triple Draw',5,'Fixed Limit'],['razz','Razz',3,'Fixed Limit'],['badugi','Badugi',4,'Fixed Limit'],['stud','7 Card Stud',3,'Fixed Limit']];
    await fresh();await play();await configureMixed(2);
    for(let hand=2;hand<=14;hand++) {
      const [type,name,count,betting]=sequence[Math.floor((hand-1)/2)%sequence.length],previous=await state();await expectPreview(name);
      await click('#newGame');const s=await waitReady();assert.equal(s.gameType,type);assert.equal(s.handNumber,hand);assert.deepEqual(s.startStacks,previous.seats.map(p=>p.stack));assert.equal(s.dealer,(previous.dealer+1)%6);assert.ok(s.seats.every(p=>p.hand.length===count));assert.ok(await ev(`document.querySelector('#stakes').textContent.includes(${JSON.stringify(betting)})`));
      const result=await play();if(type==='razz'||type==='stud')assert.ok(result.trace.includes('seventh'));if(type==='badugi')assert.ok(result.trace.includes('draw3'));
    }
    await expectPreview('5 Card Omaha');await click('#mixedToggle');assert.equal((await state()).mixed,false);await click('#newGame');assert.equal((await waitReady()).gameType,'holdem');await play();
    await click('#mixedToggle');await expectPreview('5 Card Omaha');await click('#newGame');assert.equal((await waitReady()).gameType,'5card-omaha');await play();
  });
  await check('Mixed auto-next uses the advertised plan and restart keeps the configured block length',async()=>{
    await fresh('5card-omaha');await play();await configureMixed(1);await expectPreview('2-7 Triple Draw');
    await click('#settingsOpen');await click('#setting-autoNext');await click('[data-close="settingsDialog"]');const before=await state();await delay(5200);const s=await waitReady();assert.equal(s.handNumber,2);assert.equal(s.gameType,'2-7-triple-draw');assert.deepEqual(s.startStacks,before.seats.map(p=>p.stack));
    await play();await click('#settingsOpen');await click('#setting-autoNext');await click('[data-close="settingsDialog"]');await click('#restartMatch');await waitReady();assert.equal((await state()).handsPerGame,1);await play();await expectPreview('Razz');
  });
  await check('Touch and keyboard exchange selection',async()=>{
    await fresh('badugi');await click('#callButton');await waitReady();
    await client.send('Emulation.setTouchEmulationEnabled',{enabled:true});
    const point=await ev(`(()=>{const r=document.querySelector('[data-discard-index="0"]').getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()`);
    await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...point,id:0}]});await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});assert.deepEqual((await state()).selected,[0]);
    await client.send('Input.dispatchKeyEvent',{type:'keyDown',key:' ',code:'Space',windowsVirtualKeyCode:32});await client.send('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32});assert.deepEqual((await state()).selected,[]);await client.send('Emulation.setTouchEmulationEnabled',{enabled:false});
  });
  await check('Six-seat short stacks, all-in side pots, and automatic next hand',async()=>{
    await fresh();await play();
    await ev(`window.tableState.seats.forEach((p,i)=>p.stack=[5,15,25,40,60,100][i])`);
    await click('#newGame');const result=await play();assert.equal(result.s.pot,0);assert.equal(result.s.seats.reduce((a,p)=>a+p.stack,0),245);
    assert.ok(result.s.finalPots.length>1);assert.ok(result.s.awards.length);
    await ev(`document.querySelector('#game-select').value='niu-niu'`);await click('#newGame');await play();assert.equal(await ev('document.querySelectorAll(".side-pots").length'),0);
    await click('#restartMatch');await play();await click('#settingsOpen');await click('#setting-autoNext');await click('[data-close="settingsDialog"]');
    const hand=(await state()).handNumber;await delay(5200);assert.equal((await state()).handNumber,hand+1);await waitReady();
  });
  await check('Seat-count restart gives a playable heads-up table; PL maximum is enforced in UI',async()=>{
    await fresh('5card-omaha');const initial=await state();
    assert.equal(await ev('Number(document.querySelector("#betAmount").max)'),65); // Pot 45 + call 10 + highest bet 10.
    await click('[data-size="max"]');await click('#raiseButton');await play();
    await click('#settingsOpen');await ev(`document.querySelector('#seatCount').value='2'`);await click('[data-close="settingsDialog"]');await click('#restartMatch');await waitReady();assert.equal((await state()).seats.length,2);await play();
  });
  for(const [width,height] of [[1440,900],[1280,720],[1024,768],[800,600],[390,844],[375,667],[320,740],[844,390]]) {
    await check(`table viewport ${width}×${height}: no overflow, six seats, visible controls`,async()=>{
      await client.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<650});await fresh('2-7-triple-draw');
      const result=await ev(`(()=>{const seats=[...document.querySelectorAll('[data-seat]')].map(e=>{const r=e.getBoundingClientRect();return {x:r.left,right:r.right,top:r.top,bottom:r.bottom}});return {width:innerWidth,scroll:document.documentElement.scrollWidth,height:innerHeight,dock:document.querySelector('.action-dock').getBoundingClientRect().bottom,seats}})()`);
      assert.ok(result.scroll<=width,JSON.stringify(result));assert.ok(result.seats.every(r=>r.x>=0&&r.right<=width),JSON.stringify(result));if(width>=1024)assert.ok(result.dock<=height,JSON.stringify(result));
      assert.ok(await ev(`(()=>{const setup=document.querySelector('.setup').getBoundingClientRect(),seat=document.querySelector('.seat-3').getBoundingClientRect();return seat.top>=setup.bottom})()`),'Top seat must clear setup controls');
      await screenshot(`table-viewport-${width}x${height}.png`);
      if (width === 800 || width === 844) {
        await fresh('holdem');
        const {s} = await play();
        await verifyShowdown(s, 'holdem');
        await screenshot(`table-viewport-${width}x${height}-showdown.png`);
      }
    });
  }
}
