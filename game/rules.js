// World Estates • all money values are integer dollars. A settled turn is a save point.
const COLORS=['#2998ff','#ff505b','#17c682','#ffb629'];
const aiNames=['You','Mia','Leo','Zoe'];
// Every computer player in a match uses the same strategy. The seat only
// identifies the player, their cash, and their property on the board.
const strategies={
 Easy:   {reserve:350,buyChance:.68,buildChance:.38,askingPrice:1.25},
 Normal: {reserve:240,buyChance:.90,buildChance:.69,askingPrice:1.42},
 Hard:   {reserve:155,buyChance:1,  buildChance:1,  askingPrice:1.62}
};
const difficulties=Object.keys(strategies);
const difficultyOf=level=>difficulties.includes(level)?level:'Normal';
const strategy=s=>strategies[difficultyOf(s.difficulty)];
// Nilai internal memakai ribuan rupiah; tampilan selalu Rupiah penuh.\nconst money=n=>(n<0?'−':'')+'Rp'+(Math.abs(n)*1000).toLocaleString('id-ID');
const LEVELS=['Deed','House','Villa','Hotel'];
const Fortune=[['Your export business takes off.',160],['A storm damages your offices.',-115],['Your travel startup goes public.',190],['Business license renewal.',-70],['You win a design award.',105],['Your clients cancel a booking.',-55]];
const Reward=[['Mendapat hadiah lomba kampung.',130],['Tabungan mendapat bonus.',95],['Usaha ramai pembeli.',120],['Menang undian wisata.',160]];\nconst Realita=[['Harga kebutuhan pokok naik.',-115],['Jalan rusak, kendaraan perlu diperbaiki.',-70],['Tagihan listrik datang.',-55],['Banjir mengganggu aktivitas.',-90],['Biaya sekolah bertambah.',-80],['Panen melimpah, hasil terjual baik.',105]];\nconst Sosial=[['Warga bergotong royong membantu.',80],['Iuran kegiatan kampung.',-45],['Membantu tetangga yang kesulitan.',-60],['UMKM lokal mendapat pesanan.',100]];
function createGame(limit=20,count=4,local=false,names=[],difficulty='Normal'){
 return {version:2,local,difficulty:local?null:difficultyOf(difficulty),handoff:false,turn:0,round:1,limit,phase:'ready',dice:[5,3],notice:'',event:'',log:[[0,'Ready to roll!']],owners:LAND.map(()=>-1),levels:LAND.map(()=>0),players:aiNames.slice(0,count).map((name,id)=>({name:names[id]||(local?"Player "+(id+1):name),id,cash:1500,pos:0,out:false,income:0,spent:0}))};
}
const owned=(s,p)=>LAND.map((l,i)=>i).filter(i=>s.owners[i]===p);
const district=(s,k,p=s.owners[k])=>p>=0&&LAND.every((l,i)=>l.group!==LAND[k].group||s.owners[i]===p);
const value=(s,k)=>LAND[k].price+[0,100,250,500][s.levels[k]];
const fee=(s,k)=>[100,150,250][s.levels[k]];
const sale=(s,k)=>Math.floor(value(s,k)*.65);
const net=(s,p)=>s.players[p].cash+owned(s,p).reduce((a,i)=>a+value(s,i),0);
const rank=s=>s.players.slice().sort((a,b)=>net(s,b.id)-net(s,a.id)||b.cash-a.cash||a.id-b.id);
function rent(s,k,lv=s.levels[k]){
 const n=LAND[k].price*.26+[0,64,151,310][lv];
 return Math.ceil(n*(district(s,k)?1.5:1)/5)*5;
}
function note(s,p,t){s.log.unshift([p,t]);s.log.length=Math.min(s.log.length,45)}
function sell(s,k){
 const p=s.owners[k];if(p<0)return;
 const gain=sale(s,k);
 s.players[p].cash+=gain;s.owners[k]=-1;s.levels[k]=0;
 note(s,p,'Sold '+LAND[k].name+' for '+money(gain)+'.');
}
function finishCheck(s){
 if(s.players.filter(p=>!p.out).length<2||(!s.local&&s.players[0].out))s.phase='over';
}
function pay(s,amount,to=-1){
 const p=s.players[s.turn];
 while(p.cash<amount){
  const list=owned(s,p.id).sort((a,b)=>rent(s,a)-rent(s,b));
  if(!list.length)break;
  sell(s,list[0]);
 }
 const paid=Math.min(amount,p.cash);
 p.cash-=paid;p.spent+=paid;
 if(to>=0){s.players[to].cash+=paid;s.players[to].income+=paid;}
 if(paid<amount){p.out=true;s.notice='Bankrupt. All available assets were sold.';note(s,p.id,'Declared bankruptcy.');finishCheck(s);}
}
function settle(s,dice,rng=Math.random){
 if(s.phase!=='ready')return;
 s.phase='end';s.dice=dice;s.event='';
 const p=s.players[s.turn],sum=dice[0]+dice[1],step=p.pos+sum;
 p.pos=step%LAND.length;
 const k=p.pos,l=LAND[k],owner=s.owners[k];
 note(s,p.id,'Rolled '+sum+' • '+l.name+'.');
 if(step>=LAND.length){p.cash+=200;note(s,p.id,'Melewati MULAI. Bonus '+money(200));}
 function gain(n,text){
  s.notice=text+' '+(n>=0?'+':'')+money(n);
  note(s,p.id,s.notice);
  if(n<0)pay(s,-n);else p.cash+=n;
 }
 if(l.kind==='land'){
  if(owner<0){s.phase='offer';s.notice=l.name+' is available.'}
  else if(owner===p.id){s.notice='You own '+l.name+'. No rent due.';if(p.id&&!s.local)s.notice='Already owns '+l.name+'.';}
  else {const r=rent(s,k);s.notice='Rent to '+s.players[owner].name+': '+money(r);note(s,p.id,s.notice);pay(s,r,owner);}
 }else{
  s.event=l.name;
  switch(l.kind){
   case 'card':case 'bonus':{const deck=l.deck==='realita'?Realita:l.deck==='sosial'?Sosial:(l.kind==='card'?Fortune:Reward);const [t,n]=deck[Math.floor(rng()*deck.length)];gain(n,t);break;}
   case 'start':s.notice='Depart bonus collected. +$200';break;
   case 'fee':gain(-90,'Customs duty.');break;
   case 'rest':gain(100,'Resort cashback.');break;
   case 'fest':gain(60+25*owned(s,p.id).length,'Festival dividend.');break;
   case 'air':p.pos=0;gain(200,'Fly to Depart.');break;
  }
 }
}
function decide(s,buy){
 if(s.phase!=='offer')return false;
 const p=s.players[s.turn],k=p.pos,l=LAND[k];
 if(buy){
  if(p.cash<l.price||s.owners[k]!==-1)return false;
  p.cash-=l.price;s.owners[k]=p.id;s.notice='Bought '+l.name+' for '+money(l.price)+'.';
 }else s.notice='Passed on '+l.name+'.';
 s.phase='end';note(s,p.id,s.notice);return true;
}
function build(s,k){
 const p=s.players[s.turn],cost=fee(s,k);
 if(!['ready','end','offer'].includes(s.phase)||s.owners[k]!==s.turn||!cost||cost>p.cash)return false;
 p.cash-=cost;s.levels[k]++;
 note(s,p.id,LEVELS[s.levels[k]]+' built in '+LAND[k].name+'.');return true;
}
function quote(s,k){
 if(s.local||s.owners[k]<=0)return value(s,k);
 return Math.ceil(value(s,k)*(district(s,k)?2.15:strategy(s).askingPrice)/5)*5;
}
function trade(s,k,amount){
 const seller=s.owners[k];
 if((!s.local&&s.turn!==0)||seller===s.turn||seller<0||s.phase==='over'||!Number.isInteger(amount)||amount>s.players[s.turn].cash||amount<1||(!s.local&&amount<quote(s,k)))return false;
 s.players[s.turn].cash-=amount;s.players[seller].cash+=amount;s.owners[k]=s.turn;
 note(s,s.turn,'Bought '+LAND[k].name+' from '+s.players[seller].name+' for '+money(amount)+'.');return true;
}
function next(s){
 if(s.phase!=='end')return;
 finishCheck(s);if(s.phase==='over')return;
 do{
  s.turn=(s.turn+1)%s.players.length;
  if(s.turn===0){
   if(s.round>=s.limit){s.phase='over';return;}
   s.round++;
  }
 }while(s.players[s.turn].out);
 s.cpuDone=false;s.handoff=s.local;s.phase='ready';s.event='';s.notice='';
}
function robot(s,rng=Math.random){
 const id=s.turn,p=s.players[id];
 if(s.cpuDone||s.local||id===0||p.out||s.phase==='over')return;
 const {reserve,buyChance,buildChance}=strategy(s);
 s.cpuDone=true;
 if(s.phase==='offer'){
  const l=LAND[p.pos],completes=LAND.every((m,i)=>m.group!==l.group||i===p.pos||s.owners[i]===id);
  decide(s,p.cash-l.price>=(completes?60:reserve)&&(completes||rng()<buyChance));
 }
 if(s.phase==='end'&&rng()<buildChance){
  const list=owned(s,id).filter(k=>fee(s,k)&&p.cash>=fee(s,k)+reserve+70);
  const score=k=>rent(s,k,s.levels[k]+1)/fee(s,k)+(district(s,k)?1:0);
  list.sort((a,b)=>score(b)-score(a));if(list.length)build(s,list[0]);
 }
}
