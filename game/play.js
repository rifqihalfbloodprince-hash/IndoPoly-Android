'use strict';
const $=id=>document.getElementById(id);
const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function read(key){try{return JSON.parse(localStorage.getItem(key))}catch(e){return null}}
let storage=true;function write(key,o){try{localStorage.setItem(key,JSON.stringify(o))}catch(e){storage=false}}
const settings=Object.assign({hd:(navigator.deviceMemory||6)>2,sound:true,fast:false},read('we_prefs')||{});
const pawnRate=x=>Number.isFinite(x)?Math.round(clamp(x,.25,1.5)*20)/20:.5;
settings.pawnSpeed=pawnRate(settings.pawnSpeed);
const speedText=()=>settings.pawnSpeed.toFixed(2)+'×';
const previous=read('we_v2');
let S=previous&&previous.version===2?previous:createGame(20,4,true);
// Earlier saves had one difficulty per seat. Keep their board and turn intact.
S.difficulty=S.local?null:difficultyOf(S.difficulty);
let board,busy=false,task=null,paused=false,action='',backFn=null,audio=null,ready=false,toast='',toastTime=null,flash='',resultTimer=null;
const human=()=>S.local||S.turn===0;
const active=()=>S.players[S.turn];
const editable=()=>human()&&!busy&&ready&&S.phase!=='over'&&!S.handoff;
function sfx(type){
 if(!settings.sound)return;
 try{
  if(!audio){if(type!=='tap')return;audio=new (window.AudioContext||window.webkitAudioContext)()}
  if(audio.state==='suspended')audio.resume();
  const ctx=audio,fx={tap:[640,300,.043,.05],hop:[452,712,.074,.048],cash:[1260,1880,.18,.05],knock:[182,46,.11,.075],roll:[280,70,.12,.064],fail:[216,90,.19,.06]}[type];
  const osc=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime;
  osc.type=type==='knock'?'triangle':'sine';osc.frequency.setValueAtTime(fx[0],now);osc.frequency.exponentialRampToValueAtTime(fx[1],now+fx[2]);
  gain.gain.setValueAtTime(fx[3],now);gain.gain.exponentialRampToValueAtTime(.0001,now+fx[2]);osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(now+fx[2]+.01);
 }catch(e){}
}
function ic(k){return k?'<i aria-hidden="true" class="ico">'+(ICONS[k]||ICONS.globe)+'</i>':''}
const btn=(text,a,c='',icon='',enabled=true)=>'<button class="btn '+c+'" data-do="'+a+'" '+(enabled?'':'disabled')+'>'+ic(icon)+text+'</button>';
const square=(icon,a,title)=>'<button class="ctrl '+icon+'" title="'+title+'" aria-label="'+title+'" data-do="'+a+'">'+ic(icon)+'</button>';
function tint(i){return '--tint:'+COLORS[i]+';--wash:'+COLORS[i]+'70;--pos:'+(i%2?100:0)+'% '+(i>1?100:0)+'%'}
function face(i,sz=''){return '<div class="face '+sz+'" style="'+tint(i)+'"></div>'}
const cell=(a,b)=>'<div class="cell"><span class="tag">'+a+'</span><strong>'+b+'</strong></div>';
const row=(...a)=>'<div class="row">'+a.join('')+'</div>';
const split=(a,b)=>'<div class="split"><b>'+a+'</b>'+b+'</div>';
const personName=i=>esc(S.players[i].name);
const pills=(list,sel,cmd)=>'<div class="pills">'+list.map(([v,label])=>'<button class="'+(sel===v?'on':'')+'" aria-pressed="'+(sel===v)+'" data-do="'+cmd+':'+v+'">'+label+'</button>').join('')+'</div>';
const safe=()=>{write('we_v2',S);board.update(S);hud()};
const saving=()=>write('we_prefs',settings);
function hud(){
 const p=active(),event=S.log[0],free=editable(),roll=S.phase==='ready',offer=S.phase==='offer';
 const main=busy?flash||'Rolling…':!human()?'AI Turn':roll?'Roll Dice':offer?'View Offer':S.phase==='over'?'Results':'End Turn';
 const rail=S.players.map(u=>'<button data-do="profile:'+u.id+'" class="person '+(u.id===p.id?'active':'')+(u.out?' out':'')+'" style="'+tint(u.id)+'">'+face(u.id)+'<div class="copy"><b class="name line">'+esc(u.name)+'</b><b class="cash">'+(u.out?'Out':money(u.cash))+'</b></div></button>').join('');
 $('hud').innerHTML='<img class="brand" src="logo.png" alt="World Estates">'+
 '<div class="round shell">'+ic('flag')+'Round <span>'+S.round+' / '+S.limit+'</span></div>'+
 '<div class="top">'+square('settings','settings','Settings')+square('chart-no-axes-column','standings','Standings')+square('pause','pause','Pause')+'</div>'+
 '<div class="people">'+rail+'</div>'+
 '<button class="turnbox shell" data-do="setup" style="'+tint(p.id)+'"><span class="now">Current turn</span><b class="line">'+personName(p.id)+'</b><span class="type">'+(S.local?'Local • '+S.players.length+' players':'Solo • '+(S.players.length-1)+' AI')+ic('chevron-right')+'</span></button>'+
 '<button class="activity shell" data-do="log">'+ic('scroll-text')+'<div><b class="line" style="color:'+['#80ccff','#ff989c','#79efbb','#ffd678'][event[0]]+'">'+personName(event[0])+'</b><small class="line">'+esc(event[1])+'</small></div></button>'+
 '<div class="buttons"><button class="call" data-do="main" '+(free||S.phase==='over'?'':'disabled')+'>'+ic(roll||busy?'dices':offer?'key-round':'arrow-right')+main+'</button>'+
 (free&&owned(S,S.turn).some(k=>fee(S,k))?btn('Build','builds','build','house'):'')+btn('Properties','assets','','building-2',!busy)+btn('Trade','trade','trade','handshake',free)+btn(board&&board.map?'3D Board':'View Map','map','map',board&&board.map?'rotate-3d':'map',!busy)+'</div>'+
 (toast?'<div class="toast">'+ic('map-pin')+'<b>'+esc(toast)+'</b></div>':'');
}
function message(t,duration=2300){clearTimeout(toastTime);toast=t;hud();toastTime=setTimeout(()=>{toast='';hud()},duration)}
function panel(title,icon,body,cls='',back=closePanel,accent=''){
 action=title;backFn=back;
 $('modal').innerHTML='<section role="dialog" aria-label="'+esc(title)+'" class="window '+cls+'" style="'+(accent?'--accent:'+accent:'')+'"><div class="header">'+ic(icon)+'<strong>'+esc(title)+'</strong>'+(back?'<button class="close" aria-label="Back" data-do="close">'+ic('x')+'</button>':'')+'</div><div class="body">'+body+'</div></section>';
 $('modal').hidden=false;
}
function closePanel(){
 if(S.handoff){handoff();return}
 if(S.phase==='over'){results();return}
 action='';backFn=null;$('modal').hidden=true;$('modal').innerHTML='';paused=false;board.freeze(false);hud();
}
function pauseBoard(auto=false){
 if(!ready||S.phase==='over')return;
 if(auto&&action)return;
 if(auto&&!S.local&&S.turn!==0)clearTimeout(task);
 paused=true;board.freeze(true);
 panel('Paused','pause',(S.local?'':split('Solo vs AI','<b class="match-level">'+S.difficulty+'</b>'))+
 btn('Resume','resume','blue','play')+btn('New Game','setup','pale','globe')+btn('How to Play','help','pale','circle-help')+btn('Settings','settings','pale','settings')+
 '<p style="text-align:center">'+(storage?'Progress is saved after each action.':'Storage unavailable. This match will not be saved.')+'</p>','sm',resume);
}
function resume(){closePanel();if(!busy)route()}
window.backBoard=function(){
 if(action==='Paused')return false;
 if(action){if(backFn)backFn();else if(S.handoff||S.phase==='over')return false;if(!action&&!busy&&!human())route();return true}
 pauseBoard();return true;
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseBoard(true)});
window.updateMapLabel=hud;
function paceControl(){
 return '<div class="pace"><div class="split"><label for="pawnSpeed">Pawn speed</label><output id="paceValue" for="pawnSpeed">'+speedText()+'</output></div>'+
 '<input type="range" id="pawnSpeed" min="25" max="150" step="5" value="'+Math.round(settings.pawnSpeed*100)+'" aria-valuetext="'+speedText()+'" style="--progress:'+((settings.pawnSpeed-.25)*80)+'%">'+
 '<div class="split paceEnds"><span>0.25× Slow</span><span>1.50× Fast</span></div></div>';
}
$('modal').addEventListener('input',e=>{
 const slider=e.target;
 if(slider.id!=='pawnSpeed')return;
 settings.pawnSpeed=pawnRate(slider.valueAsNumber/100);
 slider.style.setProperty('--progress',((settings.pawnSpeed-.25)*80)+'%');
 slider.setAttribute('aria-valuetext',speedText());
 $('paceValue').textContent=speedText();
 saving();
});
function config(){
 if(busy)board.freeze(true);
 const onoff=(v,k)=>pills([[1,'On'],[0,'Off']],+v,k);
 panel('Settings','settings',split('Sound effects',onoff(settings.sound,'sound'))+
 split('Graphics',pills([[0,'Eco'],[1,'High']],+settings.hd,'hd'))+
 split('Dice & AI pace',pills([[0,'Normal'],[1,'Fast']],+settings.fast,'fast'))+paceControl()+
 row(btn('Reset Camera','home','pale','rotate-3d'),btn('How to Play','help','pale','circle-help'))+btn('Done','close','blue'),'preferences',paused?()=>pauseBoard():closePanel);
}
function help(){
 panel('How to Play','circle-help','<h3>Build the biggest estate</h3><p>Take turns rolling two dice. Buy an available country when you land there, or pass. Pay rent when you visit another player’s property. Passing Depart earns $200.</p>'+
 '<h3>Grow your portfolio</h3><p>Tap Properties to build a house, a villa and then a hotel. Each upgrade increases rent. Own an entire color group to earn 50% extra rent. Trade to buy a deed from another player.</p>'+
 '<h3>Travel the board</h3><p>Fortune can help or hurt. Bonus always pays. Festival pays $60 plus $25 per property. Customs costs $90. Resort pays $100. Airport takes you to Depart for $200.</p>'+
 '<h3>Solo vs AI</h3><p>Choose one difficulty in New Game for all opponents. On higher levels they buy and build more often and ask for more money in trades. The dice work the same way on every level.</p>'+
 '<h3>Play together</h3><p>Choose Local Multiplayer in New Game. Pass this device after each turn. The next player taps Start Turn. In a trade, the seller reviews the offer and chooses whether to accept.</p>'+
 '<h3>Winning</h3><p>Net worth is cash plus full property and upgrade costs. If you owe more than your cash, your lowest-rent deeds are sold for 65% of their value until you can pay. An unpaid balance eliminates you. A solo match ends if you go bankrupt.</p><p>The last player standing wins. Otherwise, highest net worth at the end of the final round wins. Cash breaks ties.</p>'+
 '<h3>Explore in 3D</h3><p>Drag to rotate, pinch to zoom, and drag while zoomed in to pan. Tap a tile to inspect it. Double-tap the board to reset the view. Adjust Pawn speed in Settings to slow down or speed up each step for all players.</p>'+btn('Got it','close','blue'), 'wide',paused?()=>pauseBoard():closePanel);
}
let setupDraft;
function setup(){
 if(busy&&!paused)return;
 setupDraft={n:S.players.length,local:S.local,limit:S.limit,difficulty:S.local?difficultyOf(settings.soloDifficulty):S.difficulty,names:Array.from({length:4},(_,i)=>S.local&&S.players[i]?S.players[i].name:'Player '+(i+1))};
 setupView()
}
function remember(){if(setupDraft.local)document.querySelectorAll('.form-player input').forEach((el,i)=>{setupDraft.names[i]=el.value.trim()||'Player '+(i+1)})}
function setupView(){
 const v=setupDraft,refresh=action==='New Game';
 const roster=aiNames.slice(0,v.n).map((name,i)=>v.local?
  '<label class="form-player">'+face(i)+'<input placeholder="Player '+(i+1)+'" maxlength="12" aria-label="Player '+(i+1)+' name" value="'+esc(v.names[i])+'"></label>':
  '<div class="contestant">'+face(i)+'<b>'+name+'</b></div>').join('');
 const levelHint={
  Easy:'Opponents buy less often and keep more cash.',
  Normal:'Opponents balance spending and saving.',
  Hard:'Opponents build quickly and demand higher prices.'
 };
 const levelPicker='<div class="level-picker" role="group" aria-label="Difficulty">'+
  split('Difficulty',pills(difficulties.map(d=>[d,d]),v.difficulty,'difficulty'))+
  '<p>'+levelHint[v.difficulty]+'</p></div>';
 panel('New Game','globe',pills([[1,'Local Multiplayer'],[0,'Solo vs AI']],+v.local,'mode')+
 (v.local?'':levelPicker)+
 split(v.local?'Players on this device':'Total players',pills([[2,'2'],[3,'3'],[4,'4']],v.n,'count'))+
 '<div class="'+(v.local?'form-grid':'solo-roster')+'">'+roster+'</div>'+split('Rounds',pills([[12,'12'],[20,'20'],[32,'32']],v.limit,'limit'))+
 (S.log.length>1&&S.phase!=='over'?'<p>Starting a new game replaces your current match.</p>':'')+
 btn('Start Game','start','blue','play'),(v.local?'':'solo-setup ')+(refresh?'refresh':''),(paused?()=>pauseBoard():closePanel));
}
function begin(){
 remember();let v=setupDraft;
 clearTimeout(task);clearTimeout(resultTimer);clearTimeout(toastTime);toast='';flash='';busy=false;
 S=createGame(v.limit,v.n,v.local,v.local?v.names:[],v.difficulty);
 if(!S.local){settings.soloDifficulty=S.difficulty;saving()}
 board.home();closePanel();safe();route();
}
function handoff(){
 const p=active();
 panel('Pass the device','arrow-left-right','<div class="center" style="display:flex;flex-direction:column;gap:1.04rem">'+face(p.id,'xxl')+'<h2 class="line">'+personName(p.id)+'</h2><p>Round '+S.round+' of '+S.limit+' · '+money(p.cash)+' cash</p></div>'+btn('Start Turn','take','blue','play'),'sm',null,COLORS[p.id]);
}
function results(){
 const ranked=rank(S),winner=ranked[0],tie=ranked.filter(u=>net(S,u.id)===net(S,winner.id)&&u.cash===winner.cash).length>1;
 panel('Final Results','trophy','<h2 class="center">'+(tie?'A tie!':personName(winner.id)+' wins!')+'</h2>'+scoreboard()+btn('Play Again','setup','blue','rotate-ccw'),'',null);
}
function scoreboard(){return '<div>'+rank(S).map((p,i)=>'<button class="entry" data-do="profile:'+p.id+'"><b>'+(i+1)+'</b>'+face(p.id)+'<div class="copy"><b class="line">'+personName(p.id)+'</b><span class="tag">'+(p.out?'Bankrupt':owned(S,p.id).length+(owned(S,p.id).length===1?' property':' properties'))+'</span></div><div><b>'+money(net(S,p.id))+'</b><span class="tag">Net worth</span></div>'+ic('chevron-right')+'</button>').join('')+'</div>'}
function logBook(){panel('Game Log','scroll-text','<div>'+S.log.map(([p,t])=>'<div class="entry"><i class="marker" style="'+tint(p)+'"></i><div class="copy"><b>'+personName(p)+'</b><p>'+esc(t)+'</p></div></div>').join('')+'</div>')}
function entry(k,cmd,sub,right){
 const l=LAND[k];
 return '<button class="entry" data-do="'+cmd+':'+k+'"><span class="marker" style="--tint:'+l.color+'"></span><div class="copy"><b class="line">'+l.name+'</b><span class="tag line">'+esc(sub)+'</span></div><b>'+right+'</b>'+ic('chevron-right')+'</button>'
}
function assets(id=S.turn){
 const p=S.players[id],a=owned(S,id);
 panel(p.name+' • Properties','building-2',row(cell('Cash',money(p.cash)),cell('Net worth',money(net(S,id))),cell('Rent earned',money(p.income)))+
 (a.length?'<div>'+a.map(k=>entry(k,'inspect',LEVELS[S.levels[k]]+(district(S,k)?' • Full set':''),money(rent(S,k))+' rent')).join('')+'</div>':
 '<p>No properties yet. Land on an available country and buy its deed to collect rent.</p>')+
 (editable()&&id===S.turn?btn('View Map','map','pale','map'):'')+btn('Done','close','blue'),'wide');
}
const explain={fee:'Pay $90 in customs duty.',card:'Draw a Fortune card for a surprise gain or expense.',bonus:'Collect one reward from the Bonus deck.',air:'Fly directly to Depart and collect $200.',rest:'Get $100 in resort cashback.',fest:'Collect $60 plus $25 per property you own.',start:'Collect $200 every time you pass Depart.'};
function examine(k,fromList=false){
 if(busy||!ready)return;
 let l=LAND[k],p=active(),owner=S.owners[k],mine=owner===p.id;
 if(l.kind!=='land'){panel(l.name,'map-pin','<p>'+explain[l.kind]+'</p>'+btn('Close','close','blue'),'sm');return}
 let lv=S.levels[k],cost=fee(S,k),a=LAND.map((x,i)=>i).filter(i=>LAND[i].group===l.group);
 let text=row(cell('Deed price',money(l.price)),cell('Rent',money(rent(S,k))))+
 '<div><b>'+(owner<0?'Available':personName(owner)+' • '+LEVELS[lv])+'</b><p>'+a.map(i=>LAND[i].name).join(' • ')+' — '+(district(S,k)?'full set bonus active':'own the set for +50% rent')+'</p></div>';
 if(mine&&editable()){
  if(cost)text+='<p>Next rent: '+money(rent(S,k,lv+1))+'</p>'+btn('Build '+LEVELS[lv+1]+' • '+money(cost),'build:'+k,'good','house',cost<=p.cash);
  text+=btn('Sell to Bank • '+money(sale(S,k)),'sell:'+k,'pale','hand-coins');
 }else if(owner>=0&&editable())text+=btn('Make Offer','bid:'+k,'blue','handshake',p.cash>0);
 if(owner<0&&editable()&&p.pos===k&&S.phase==='offer')text+=btn('Buy • '+money(l.price),'buy','blue','key-round',p.cash>=l.price);
 text+=btn('Close','close','pale');
 panel(l.name,'map-pin',text,'sm',fromList?()=>assets(owner):closePanel,l.color);
}
function offer(){
 const k=active().pos,l=LAND[k],p=active();
 panel(l.name,'key-round',row(cell('Price',money(l.price)),cell('Base rent',money(rent(S,k))),cell('Your cash',money(p.cash)))+
 '<p>'+(p.cash<l.price?'Not enough cash. Sell a property to raise funds or pass.':'Buy this deed to collect rent from other players.')+'</p>'+
 row(btn('Pass','pass','pale'),btn('Buy Property','buy','good','key-round',p.cash>=l.price)),'',closePanel,l.color)
}
function tradeList(){
 const a=S.owners.map((n,i)=>i).filter(k=>S.owners[k]>=0&&S.owners[k]!==S.turn);
 panel('Trade','handshake',a.length?'<p>Choose a property to buy from another player.</p><div>'+a.map(k=>entry(k,'bid',S.players[S.owners[k]].name,money(value(S,k)))).join('')+'</div>':'<p>No other player owns a property yet. Their deeds will appear here when available.</p>', 'sm');
}
let bid=null;
function tradeDialog(k){
 const p=active(),seller=S.owners[k],price=S.local?value(S,k):quote(S,k);
 bid={k,amount:price};
 panel('Buy '+LAND[k].name,'handshake','<h3>Owner: '+personName(seller)+'</h3>'+row(cell('Your cash',money(p.cash)),cell('Rent',money(rent(S,k))))+
 (S.local?'<label>Offer amount ($)<input id="amount" type="number" inputmode="numeric" min="1" max="'+p.cash+'" value="'+Math.min(price,p.cash)+'"></label><p id="bidwarn">The seller must agree to this price.</p>':'<p>Asking price: <b>'+money(price)+'</b></p>')+
 btn(S.local?'Send Offer':'Buy • '+money(price),S.local?'sendbid':'accept','good','handshake',S.local?p.cash>0:p.cash>=price),'sm',tradeList);
}
function review(){
 const n=Number($('amount').value),k=bid.k,id=S.owners[k];
 if(!Number.isInteger(n)||n<1||n>active().cash){$('bidwarn').textContent='Enter an amount from $1 to '+money(active().cash)+'.';return}
 bid.amount=n;panel('Review Trade','handshake','<h3>Pass to '+personName(id)+'</h3><p>'+personName(S.turn)+' offers <b>'+money(n)+'</b> for your property in <b>'+LAND[k].name+'</b>, including any upgrades. Its current rent is '+money(rent(S,k))+'.</p>'+row(btn('Decline','decline','pale'),btn('Accept','accept','good')),'sm',null,COLORS[id]);
}
function rollDice(){
 if(S.phase!=='ready'||busy||paused||action||!ready||S.handoff)return;
 const die=()=>Math.floor(Math.random()*6)+1;
 const dice=[die(),die()],p=active();busy=true;flash='Rolling…';toast='';hud();sfx('roll');
 board.roll(dice,p.id,p.pos,(settings.fast?.55:1)*(human()?1:.67),()=>{flash=dice[0]+' + '+dice[1];hud()},()=>{
  settle(S,dice);busy=false;safe();route(true);
 });
}
function route(landed=false){
 clearTimeout(task);
 if(paused||action||!ready)return;
 if(S.phase==='over'){results();return}
 if(S.handoff){handoff();return}
 if(!human()){
  if(landed)message(active().name+' • '+LAND[active().pos].name,900);
  task=setTimeout(()=>{
   if(paused||action)return;
   if(S.phase==='ready'){rollDice();return}
   robot(S);safe();
   task=setTimeout(()=>{if(!paused&&!action)endTurn()},settings.fast?260:620);
  },settings.fast?260:600);
  return;
 }
 if(S.phase==='offer'){offer();return}
 if(landed&&S.event){panel(S.event,S.event==='AIRPORT'?'plane':'gift','<h3>'+esc(S.notice)+'</h3>'+row(cell('Cash',money(active().cash)),cell('Net worth',money(net(S,S.turn))))+btn('Continue','close','blue'),'sm');return}
 if(landed)message(S.notice);
}
function endTurn(){
 if(S.phase!=='end'||busy)return;
 next(S);toast='';board.home();safe();route()
}
function handle(cmd){
 const [a,b]=cmd.split(':'),k=Number(b);
 sfx('tap');
 switch(a){
  case 'main':if(S.phase==='over')results();else if(editable()){if(S.phase==='ready')rollDice();else if(S.phase==='offer')offer();else endTurn()}break;
  case 'close':if(backFn)backFn();break;
  case 'pause':pauseBoard();break;
  case 'resume':resume();break;
  case 'take':S.handoff=false;closePanel();safe();break;
  case 'setup':setup();break;
  case 'difficulty':setupDraft.difficulty=difficultyOf(b);setupView();break;
  case 'mode':case 'count':case 'limit':remember();if(a==='mode')setupDraft.local=!!k;if(a==='count')setupDraft.n=k;if(a==='limit')setupDraft.limit=k;setupView();break;
  case 'start':board.cancel();begin();break;
  case 'settings':config();break;
  case 'help':help();break;
  case 'hd':case 'sound':case 'fast':settings[a]=!!k;saving();if(a==='hd')board.resize();config();break;
  case 'home':board.home();if(paused)pauseBoard();else closePanel();break;
  case 'log':logBook();break;
  case 'standings':panel('Standings','trophy',scoreboard()+btn('Done','close','blue'));break;
  case 'builds':{
   const list=owned(S,S.turn).filter(i=>fee(S,i));
   panel('Build','house','<p>Choose a country to upgrade. Your cash: '+money(active().cash)+'.</p><div>'+list.map(i=>entry(i,'inspect',LEVELS[S.levels[i]+1]+' • Rent '+money(rent(S,i,S.levels[i]+1)),money(fee(S,i)))).join('')+'</div>','sm');break;
  }
  case 'assets':assets();break;
  case 'profile':assets(k);break;
  case 'inspect':examine(k,true);break;
  case 'map':if(!busy){board.toggleMap();closePanel();hud();}break;
  case 'buy':case 'pass':if(editable()&&decide(S,a==='buy')){closePanel();safe();if(a==='buy')sfx('cash');message(S.notice)}break;
  case 'sell':if(editable()&&S.owners[k]===S.turn)panel('Sell '+LAND[k].name,'hand-coins','<p>The bank pays '+money(sale(S,k))+' for this deed and all improvements. The property will become available again.</p>'+row(btn('Cancel','close','pale'),btn('Sell','sellnow:'+k,'red')),'sm',()=>examine(k));break;
  case 'sellnow':if(editable()&&S.owners[k]===S.turn){sell(S,k);safe();sfx('cash');assets()}break;
  case 'build':if(editable()&&build(S,k)){safe();sfx('cash');closePanel();board.focusTile(k);message(LEVELS[S.levels[k]]+' built in '+LAND[k].name);hud()}break;
  case 'trade':if(editable())tradeList();break;
  case 'bid':if(editable())tradeDialog(k);break;
  case 'sendbid':if(editable())review();break;
  case 'accept':case 'decline':{
   const sold=a==='accept'&&editable()&&trade(S,bid.k,bid.amount);safe();
   if(sold)sfx('cash');
   if(S.local)panel(sold?'Offer Accepted':'Offer Declined','handshake','<h3>Return to '+personName(S.turn)+'</h3><p>'+(sold?LAND[bid.k].name+' sold for '+money(bid.amount)+'.':'No property changed hands.')+'</p>'+btn('Continue','close','blue'),'sm');
   else{closePanel();message(sold?'Trade completed.':'Offer declined.')}break;
  }
 }
}
$('stage').addEventListener('click',e=>{
 const item=e.target.closest('button[data-do]');
 if(!item||item.disabled)return;
 const wasOpen=!!action;
 if(!wasOpen&&busy&&!['pause','settings'].includes(item.dataset.do))return;
 handle(item.dataset.do);
 if(wasOpen&&!action&&!busy&&!human())route();
});
window.addEventListener('keydown',e=>{if(e.key==='Escape')backBoard()});
try{
 board=world($('board'),(k)=>examine(k),()=>{
  ready=true;hud();requestAnimationFrame(()=>{$('splash').hidden=true;route()})
 });
 board.update(S);hud()
}catch(err){console.error(err);$('offline').hidden=false;}
