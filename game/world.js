'use strict';
const TAU=2*Math.PI, Q=Math.PI/4, T=THREE;
const DEG=Math.PI/180,HALF=5.1875;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
function at(k,depth=HALF){
 const p=k%8,t=p?5-1.25*p:HALF;
 return [[t,depth],[-depth,t],[-t,-depth],[depth,-t]][Math.floor(k/8)];
}
function world(host,openCell,loaded){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,1,.12,130),r=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
 host.appendChild(r.domElement);const el=r.domElement;
 r.setClearColor(0,0);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;r.shadowMap.autoUpdate=false;
 const manager=new T.LoadingManager(),loader=new T.TextureLoader(manager);
 let seed=1244;function ran(){seed=(seed*16807)%2147483647;return seed/2147483647;}
 const choose=xs=>xs[Math.floor(ran()*xs.length)];
 const quality=()=>settings.hd&&r.capabilities.maxTextureSize>=4096;
 const sun=new T.DirectionalLight(0xffecd0,2.05);sun.position.set(-5,11,4);sun.castShadow=true;
 Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:1,far:32});sun.shadow.mapSize.set(quality()?2048:1024,quality()?2048:1024);
 sun.shadow.bias=-.00035;sun.shadow.normalBias=.01;sun.shadow.radius=2;
 scene.add(sun,new T.HemisphereLight(0xfffaff,0xffe7dd,1.72));
 const blue=new T.DirectionalLight(0xd3eaff,.76);blue.position.set(6,2,-4);scene.add(blue);
 const group=(parent=scene,rot=0)=>{let g=new T.Group();parent.add(g);g.rotation.y=rot;return g;};
 const city=group(scene,Q),table=group(scene,Q),blocks=group(),bg=group();
 const mats=new Map(),textures={};
 const phong=(c,opts={})=>new T.MeshPhongMaterial({color:c,specular:0x13100d,shininess:22,...opts});
 function material(c){if(c.isMaterial)return c;if(!mats.has(c))mats.set(c,phong(c));return mats.get(c);}
 function tex(name){
  if(textures[name])return textures[name];
  const t=typeof name==='string'?loader.load(name):new T.CanvasTexture(name);
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(r.capabilities.getMaxAnisotropy(),8);
  if(typeof name==='string')textures[name]=t;return t;
 }
 function mesh(parent,g,m,x,y,z,shadow=true){
  const o=new T.Mesh(g,Array.isArray(m)?m:material(m));o.position.set(x,y,z);parent.add(o);
  o.castShadow=shadow;o.receiveShadow=true;return o;
 }
 const cube=new T.BoxGeometry(1,1,1),plane=new T.PlaneGeometry(1,1),ball=new T.SphereGeometry(1,24,16);
 function box(p,x,y,z,w,h,d,c,rad=0,shadow=true){
  const o=mesh(p,rad?new RoundedBoxGeometry(w,h,d,2,rad):cube,c,x,y,z,shadow);
  if(!rad)o.scale.set(w,h,d);return o;
 }
 function disk(p,x,y,z,t,b,h,c,n=24,shadow=true){return mesh(p,new T.CylinderGeometry(t,b,h,n),c,x,y,z,shadow)}
 function orb(p,x,y,z,a,b,c,m){const s=mesh(p,ball,m,x,y,z);s.scale.set(a,b,c);return s}
 function decal(p,x,y,z,w,h,m,angle=0){
  const f=mesh(p,plane,m,x,y,z,false);f.scale.set(w,h,1);f.rotation.order='YXZ';f.rotation.set(-Math.PI/2,angle,0);return f;
 }
 function canvas(w,h,paint){const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);return c;}
 function surface(name,opts={}){return phong(0xffffff,{map:tex(name),specular:0x080808,...opts});}
 const softShadow=new T.MeshBasicMaterial({map:tex(canvas(128,128,c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64);
  for(const [stop,a] of [[0,.63],[.38,.44],[.65,.2],[1,0]])g.addColorStop(stop,'rgba(35,16,4,'+a+')');c.fillStyle=g;c.fillRect(0,0,128,128);
 })),transparent:true,depthWrite:false});
 function shadow(p,x,z,w,h,y=.012){return decal(p,x,y,z,w,h,softShadow)}
 const texname=name=>name+(quality()?'.jpg':'-eco.jpg');
 const wood=surface(texname('walnut'),{specular:0x241711,shininess:14});
 decal(table,0,-.318,2.28,45,22,wood);
 box(scene,0,-.195,0,12.16,.24,12.16,'#392623',.06);
 box(scene,0,-.108,0,12.17,.036,12.17,'#ecb952',.016);
 box(scene,0,-.048,0,12.15,.101,12.15,'#192935',.036);
 const boardMat=surface(texname('board'));
 decal(scene,0,.004,0,12,12,boardMat);
 const edge=canvas(128,128,(c)=>{let g=c.createLinearGradient(0,0,0,128);g.addColorStop(0,'#1e1009b0');g.addColorStop(1,'#21160000');c.fillStyle=g;c.fillRect(0,0,128,128)});
 const shadowM=new T.MeshBasicMaterial({map:tex(edge),transparent:true,depthWrite:false});
 for(let j=0;j<4;j++){let s=group(scene,j*Math.PI/2);decal(s,0,-.311,6.24,12.15,.33,shadowM)}
 // Screen-printed mini city. Batch the thousands of individual architectural details.
 const geos={cube,leaf:new T.DodecahedronGeometry(1,0),trunk:new T.CylinderGeometry(.75,1,1,7),rod:new T.CylinderGeometry(1,1,1,8)};
 const bundles={};
 function piece(kind,x,y,z,w,h,d,c,yaw=0,pitch=0,roll=0){
  (bundles[kind]||(bundles[kind]=[])).push([x,y,z,w,h,d,c,yaw,pitch,roll]);
 }
 function b(x,y,z,w,h,d,c,yaw=0){piece('cube',x,y,z,w,h,d,c,yaw);}
 function batch(){
  const mat=phong(0xffffff,{specular:0x080908});
  for(const k in bundles){
   let a=bundles[k],o=new T.InstancedMesh(geos[k],mat,a.length);o.receiveShadow=o.castShadow=true;
   const dummy=new T.Object3D();
   a.forEach(([x,y,z,w,h,d,c,ya,pi,ro],i)=>{
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(pi,ya,ro);dummy.updateMatrix();
    o.setMatrixAt(i,dummy.matrix);o.setColorAt(i,new T.Color(c));
   });city.add(o);
  }
 }
 const ivory='#f8efdb',trim='#d9cbb9',dark='#2e4555',glass='#346289',brass='#d79e38';
 // Landscaped park, street grid and waterfront
 const parkM=surface(canvas(1536,1024,(c,W,H)=>{
  c.fillStyle='#78b44d';c.fillRect(0,0,W,H);
  for(let i=0;i<66000;i++){c.fillStyle=choose(['#afcb543b','#315b1659','#86bd6551']);c.fillRect(ran()*W,ran()*H,ran()*6+1,ran()*5+1);}
  const drawStreet=(a,b,x,y)=>{c.beginPath();c.moveTo(a,b);c.lineTo(x,y);for(let [w,col] of [[83,'#d2d1c1'],[66,'#fff5cf'],[59,'#586267'],[3,'#f7e0a5']]){c.strokeStyle=col;c.setLineDash(w===3?[15,10]:[]);c.lineWidth=w;c.stroke();}c.setLineDash([])};
  [250,609,932].forEach(z=>drawStreet(0,z,W,z));[210,570,957,1320].forEach(x=>drawStreet(x,0,x,H));
  for(let x of [210,570,957,1320])for(let z of [250,609,932])for(let i=-2;i<3;i++){
   c.fillStyle='#fcf7df';c.fillRect(x+i*10-3,z+35,6,14);c.fillRect(x+i*10-3,z-49,6,14);
  }
 }));
 box(city,0,.05,-1.18,6.55,.085,4.1,'#d7b776',.04);
 decal(city,0,.095,-1.18,6.55,4.1,parkM);
 // chamfer the back corners visually with two side parks and a lake
 function tree(x,z,s=1,y=.097){
  const col=choose(['#4c922f','#81b23a','#30753c','#458732','#598f21','#309657']);
  piece('trunk',x,y+.16*s,z,.036*s,.32*s,.036*s,'#855735');
  piece('leaf',x,y+.35*s,z,.148*s,.21*s,.15*s,col,ran()*6,ran()*.45,ran()*.34);
  piece('leaf',x+.066*s,y+.44*s,z+.012*s,.096*s,.127*s,.093*s,choose(['#7cae3e','#80ba48','#5f9d39']),ran()*6);
 }
 function hedge(a,z,n,d=.21,y=.099){for(let i=0;i<n;i++)tree(a+d*i,z,.42+ran()*.34,y)}
 const pal=[['#e2dfcd','#4a8099','#255272'],['#f5eacc','#4a6781','#244661'],['#a8c3cf','#3e8faa','#18456e'],['#ffd7a8','#647989','#485573'],['#d0e8ef','#448299','#205d75']];
 function tower(x,z,w,d,h,type=0,tier=0,base=.11){
  const [wall,lite,deep]=pal[type],top=base+h,stories=Math.max(2,Math.round(h/.17));
  const count=Math.max(3,Math.round(w/.14)),side=Math.max(3,Math.round(d/.14));
  b(x,base+.024,z,w+.12,.055,d+.12,'#b5b7a6');
  b(x,base+h/2,z,w,h,d,wall);
  for(let j=0;j<stories;j++){
   const a=h/stories,yy=base+(j+.55)*a;
   const color=()=>ran()<.086?'#ffd890':(ran()<.45?lite:deep);
   if(type===2||type===4){
    b(x,yy,z,w*1.012,a*.87,d*1.012,choose([lite,deep,lite]));
   }else{
    for(let f of [1,-1]){
     for(let i=0;i<count;i++)b(x+(i+.5-count/2)*w/count,yy,z+f*d*.5,w/count*.71,a*.74,.014,color());
     for(let i=0;i<side;i++)b(x+f*w*.5,yy,z+(i+.5-side/2)*d/side,.014,a*.74,d/side*.71,color());
    }
   }
  }
  if(type===2||type===4||h>1.38){
   for(let i=1;i<count;i++)b(x+(i/count-.5)*w,base+h*.52,z,.024,h*.98,d+.042,wall);
   for(let i=1;i<side;i++)b(x,base+h*.52,z+(i/side-.5)*d,w+.04,h*.98,.024,wall);
  }
  b(x,top+.01,z,w+.048,.052,d+.05,ivory);b(x,top+.045,z,w*.87,.024,d*.86,'#84929a');
  if(tier){
   tower(x,z,w*.76,d*.76,h*.34,type,tier-1,top+.038);
  }else{
   b(x-.064,top+.08,z,w*.43,.094,d*.46,trim);
   b(x+w*.21,top+.099,z-.08,w*.16,.12,d*.21,dark);
  }
 }
 tower(-.01,-1.64,.94,.94,2.05,1,2);
 disk(city,-.01,3.05,-1.64,.045,.255,.46,brass,4);disk(city,-.01,3.48,-1.64,.009,.034,.52,'#d7992a',10);
 orb(city,-.01,3.738,-1.64,.04,.04,.04,'#ffde6c');
 tower(-1.51,-1.5,.72,.75,1.65,2,1);tower(1.55,-1.56,.83,.7,1.88,4,1);
 tower(-1.01,-2.73,.63,.62,1.76,3,0);tower(.94,-2.77,.69,.69,1.92,0,0);
 tower(-2.8,-1.54,.55,.78,1.05,3);tower(2.82,-1.55,.58,.61,.94,1);
 tower(-1.52,-.15,.74,.65,.6,0);tower(1.53,-.145,.81,.66,.59,3);
 tower(-2.82,-.135,.63,.58,.4,1);tower(2.8,-.18,.56,.71,.45,4);
 tower(-.5,-.71,.4,.39,.44,3);tower(.5,-.71,.4,.39,.38,4);
 for(let sign of [-1,1]){
  for(let i=0;i<6;i++)tree(sign*(.72+i*.405),-2.09,.58+ran()*.5);
  for(let i=0;i<5;i++)tree(sign*(1+i*.43),.29,.44+ran()*.37);
  for(let x of [2.57,2.98])for(let z of [-2.7,-2.35])tree(sign*x,z,.8);
  for(let z of [-.81,-.52,-1.05])tree(2.57*sign,z,.54+ran()*.42);
  for(let x of [.49,.82])tree(x*sign,.19,.55);
  for(let j=0;j<8;j++){
   const x=sign*(3.48+ran()*(j<4?.81:.35));tree(x,(j-4)*.37,.63+ran()*.84,.03);
  }
  for(let j=0;j<7;j++){tree(sign*(4-j*.37),1.55+j*.36,.5+ran()*.29,.023);}
 }
 for(let j=0;j<7;j++){tree(j*.34-1.05,-3.7,1,.025)}
 // Fountain
 disk(city,0,.156,-.084,.452,.485,.124,'#f5deb6',40);
 disk(city,0,.223,-.084,.39,.39,.023,'#16bae4',40);
 disk(city,0,.27,-.084,.042,.15,.13,'#fcede2');
 disk(city,0,.415,-.084,.15,.042,.165,'#ecac42');
 orb(city,0,.587,-.084,.104,.104,.104,phong('#ffc44d',{specular:0xfff1b6,shininess:50}));
 for(let i=0;i<8;i++)for(let j=1;j<9;j++){
  let t=j/9;
  piece('leaf',.33*t*Math.cos(i*Q),.27+Math.sin(t*Math.PI)*.135,-.084+.33*t*Math.sin(i*Q),.018,.024,.018,'#99edff');
 }
 // Miniature bridges
 for(const sign of [-1,1]){
  const x=sign*3.42;
  b(x,.038,-.23,.45,.043,3.81,'#328cbe');
  for(let j=0;j<24;j++)b(x+ran()*.24-.12,.064,-2.07+ran()*3.53,.09,.005,.012,'#94d8e2');
  b(x,.102,-.803,.92,.068,.29,'#bbb598');
  for(let side of [-1,1]){
   for(let v of [-1,1])b(x+side*.244,.33,-.803+.14*v,.045,.58,.034,'#eb5430');
   b(x+side*.244,.563,-.803,.055,.044,.31,'#f85334');
   for(let j=-7;j<=7;j++){
    const h=.085+.27*Math.pow(j/7,2);
    b(x+j*.034,.135+h/2,-.803+side*.14,.009,h,.009,'#ffead2');
    b(x+j*.034,.135+h,-.803+side*.14,.042,.026,.02,'#ff5830');
   }
  }
 }
 // Two miniature landmarks at the ends of the promenade
 function beam(x1,y1,z1,x2,y2,z2,stroke,c){
  const v=new T.Vector3(x2-x1,y2-y1,z2-z1);
  const e=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.clone().normalize()));
  piece('cube',(x1+x2)/2,(y1+y2)/2,(z1+z2)/2,stroke,v.length(),stroke,c,e.y,e.x,e.z);
 }
 for(let side of [-1,1]){
  const x=4.46*side;
  disk(city,x,.062,0,.84,.87,.098,'#e3c59a',36);
  disk(city,x,.118,0,.76,.768,.025,'#74ac50',36);
  for(let j=0;j<8;j++){const t=j*.37;tree(x+.68*Math.cos(t),.68*Math.sin(t),.4+ran()*.24,.13);}
 }
 const ex=-4.45,bronze='#9e6238';
 for(let s of [-1,1])for(let t of [-1,1]){
  for(let [a,H,aa,HH] of [[.44,.12,.239,.65],[.239,.65,.107,1.18],[.107,1.18,.025,2.02]]){
   beam(ex+s*a,H,t*a,ex+s*aa,HH,t*aa,.067,bronze);
   beam(ex+s*a,H,t*a,ex-s*aa,HH,t*aa,.025,brass);
   beam(ex+s*a,H,t*a,ex+s*aa,HH,-t*aa,.025,brass);
  }
 }
 for(let [y,w] of [[.65,.64],[1.18,.42],[2,.18]])b(ex,y,0,w,.091,w,bronze);
 b(ex,2.22,0,.036,.38,.036,brass);
 const wheel=group(city);wheel.position.set(4.42,1.015,.08);
 for(let side of [-1,1]){
  let rim=mesh(wheel,new T.TorusGeometry(.787,.022,6,44),'#faf4e3',0,0,side*.088);
  for(let j of [-1,1])beam(4.42+j*.48,.13,side*.22,4.42,1.02,side*.145,.055,'#ce4b2e');
 }
 for(let j=0;j<12;j++){
  let a=TAU*j/12;
  let spoke=box(wheel,.395*Math.cos(a),.395*Math.sin(a),0,.79,.017,.017,ivory);spoke.rotation.z=a;
  box(wheel,.787*Math.cos(a),.787*Math.sin(a),0,.165,.171,.26,['#ef5946','#ffbf41','#199db5'][j%3],.035);
 }
 orb(wheel,0,0,.047,.13,.13,.19,'#e54339');
 batch();
 const cars=[];
 for(let j=0;j<6;j++){
  const g=group(city);
  box(g,0,.148,0,.192,.071,.087,choose(['#fdb300','#ff5141',ivory,'#1784ea']),.02,false);
  box(g,.008,.2,0,.108,.049,.075,'#263b50',.015,false);
  cars.push(g);
 }
 function decks(x,name,angle){
  const d=group(city,angle);d.position.set(x,0,1.29);
  shadow(d,0,.024,1.73,2.22);
  box(d,0,.121,0,1.036,.19,1.455,'#fff6da',.033);
  for(let j=0;j<5;j++)box(d,0,.049+j*.034,0,1.043,.008,1.46,'#c1af96',.003,false);
  decal(d,0,.221,0,1.035,1.454,surface(name+'.png'));
 }
 decks(-2.73,'card',-.22);decks(2.73,'bonus',.22);
 // Porcelain cup and matte coaster on the far side of the table.
 // The board rotates relative to this tabletop. Keep the entire coaster beyond
 // the swept radius of the board's four corners, even at diagonal angles.
 const cup=group(table);cup.name='Coffee cup';cup.position.set(-7.12,-.308,-7.05);
 const glaze=phong('#122c4e',{shininess:65,specular:0x64625b});
 shadow(cup,.19,.08,3.93,2.74,.003);
 disk(cup,0,.057,0,1.21,1.21,.089,'#493027',52,false);
 disk(cup,0,.102,0,1.155,1.175,.024,'#b77742',52,false);
 const profile=[[.001,.12],[.656,.12],[.74,.145],[.801,.225],[.836,.36],[.938,1.76],[.926,1.815],[.888,1.832],[.85,1.78],[.79,.56],[.03,.55]];
 mesh(cup,new T.LatheGeometry(profile.map(a=>new T.Vector2(...a)),54),glaze,0,0,0,false);
 mesh(cup,new T.TorusGeometry(.897,.038,12,54),'#fbe6b9',0,1.804,0,false).rotation.x=Math.PI/2;
 mesh(cup,new T.TorusGeometry(.455,.109,10,36),glaze,-.922,1.056,0,false).scale.y=1.21;
 disk(cup,0,1.596,0,.847,.81,.032,'#401e13',52,false);
 const medallion=mesh(cup,new T.TorusGeometry(.338,.021,8,40),brass,0,.989,.884,false);
 medallion.rotation.x=.073;
 for(let j=-1;j<=1;j++)box(cup,.125*j,.959-.046*Math.abs(j),.899,.084,.374-.112*Math.abs(j),.02,'#ffe2a7',0,false).rotation.x=.077;
 const crest=surface('logo.png',{transparent:true,alphaTest:.31});
 const sign=decal(city,0,.11,1.285,3.04,1.44,crest);sign.rotation.x=-Math.PI*.46;
 // sculpted enamel pawns on brass stands
 const pawns=[],spots=[],current=[];
 for(let i=0;i<4;i++){
  const p=group(),c=phong(COLORS[i],{specular:0x8c7865,shininess:36});
  const m=phong('#f6bb4b',{specular:0xf3ad56,shininess:38});
  disk(p,0,.033,0,.183,.202,.061,m,24,false);disk(p,0,.084,0,.16,.181,.066,c,24,false);
  disk(p,0,.188,0,.072,.147,.174,c,24,false);disk(p,0,.278,0,.105,.11,.057,m,24,false);
  orb(p,0,.416,0,.157,.165,.157,c).castShadow=false;
  pawns.push(p);spots.push(shadow(scene,0,0,.65,.62));
  const ring=mesh(scene,new T.RingGeometry(.244,.29,32),new T.MeshBasicMaterial({color:COLORS[i],transparent:true,side:T.DoubleSide}),0,.025,0,false);ring.rotation.x=-Math.PI/2;current.push(ring);
 }
 function pawnPos(k,i){
  let [x,z]=at(k);
  if(k%8===0)return [x+(i%2?1:-1)*.255,z+(i>1?1:-1)*.25];
  const a=Math.floor(k/8)*Math.PI/2,t=(i%2?1:-1)*.245,v=i>1?.33:-.055;
  return [x+Math.cos(a)*t-Math.sin(a)*v,z+Math.sin(a)*t+Math.cos(a)*v];
 }
 let placed='';
 function update(s){
  pawns.forEach((p,i)=>{
   const player=s.players[i];spots[i].visible=p.visible=!!player&&!player.out;current[i].visible=p.visible&&s.turn===i;
   if(!p.visible)return;
   const [x,z]=pawnPos(player.pos,i);p.position.set(x,.012,z);spots[i].position.set(x,.014,z);current[i].position.set(x,.025,z);
  });
  let sig=s.owners.join(',')+':'+s.levels.join(',');
  if(sig!==placed){
   placed=sig;blocks.traverse(o=>{if(o.geometry&&o.geometry!==cube&&o.geometry!==plane)o.geometry.dispose()});blocks.clear();
   s.owners.forEach((owner,k)=>{
    if(owner<0)return;
    const g=group(blocks,-Math.floor(k/8)*Math.PI/2),[x,z]=at(k,4.51);g.position.set(x,0,z);
    const col=COLORS[owner],lv=s.levels[k];
    box(g,0,.055,0,.99,.085,.265,col,.026);
    box(g,0,.108,0,.72,.027,.157,ivory);
    if(lv===3){
     box(g,0,.394,0,.56,.584,.314,col);
     for(let f=0;f<3;f++)box(g,0,.22+.155*f,0,.44,.067,.32,ivory);
     box(g,0,.723,0,.62,.07,.38,'#dc253f');
    }else if(lv>0){
     for(let m=0;m<lv;m++){
      const xx=(m-(lv-1)*.5)*.42;
      box(g,xx,.221,0,.34,.24,.3,ivory);
      box(g,xx,.348,0,.29,.29,.35,col).rotation.z=Q;
      box(g,xx,.192,0,.09,.154,.31,dark);
     }
    }
   });r.shadowMap.needsUpdate=true;
  }
  setDice(s.dice);
 }
 // Real rounded dice. The order is +X,-X,+Y,-Y,+Z,-Z, with opposite faces adding up to seven.
 function pip(n){
  const c=canvas(384,384,(ctx,w,h)=>{
   ctx.fillStyle='#fffcf4';ctx.fillRect(0,0,w,h);
   function dot(i,j){const x=w/2+i*98,y=h/2+j*98;const g=ctx.createRadialGradient(x,y-7,6,x,y,33);
    g.addColorStop(0,'#050919');g.addColorStop(.77,'#172237');g.addColorStop(.91,'#354458');g.addColorStop(1,'#b9b3a1');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,32,0,TAU);ctx.fill();
   }
   if(n%2)dot(0,0);if(n>=2){dot(-1,-1);dot(1,1)}if(n>=4){dot(1,-1);dot(-1,1)}if(n===6){dot(1,0);dot(-1,0)}
  });return surface(c,{specular:0x282322,shininess:42});
 }
 const dm=[3,4,1,6,2,5].map(pip),dg=new RoundedBoxGeometry(.98,.98,.98,5,.167);
 const dice=[],diceSh=[];
 const contact=new T.MeshBasicMaterial({map:tex(canvas(128,128,(c)=>{
  c.fillStyle='rgba(22,10,16,.5)';c.shadowColor='#0d0c0c';c.shadowBlur=14;c.fillRect(24,24,80,80)
 })),transparent:true,depthWrite:false});
 const contactDice=[];
 for(let j=0;j<2;j++){dice.push(mesh(city,dg,dm,0,0,0,false));diceSh.push(shadow(city,0,0,1.75,1.68));contactDice.push(decal(city,0,.016,0,1.54,1.54,contact,j?-.32:.26));}
 function orient(n,j){
  let [x,z]=[[0,0],[0,0],[-Math.PI/2,0],[0,Math.PI/2],[0,-Math.PI/2],[Math.PI/2,0],[Math.PI,0]][n];
  return new T.Quaternion().setFromEuler(new T.Euler(x,j?-.32:.26,z,'YXZ'));
 }
 function setDice(numbers){dice.forEach((d,j)=>{let xx=j?.685:-.685,zz=j?4.04:3.89;d.position.set(xx,.505,zz);d.quaternion.copy(orient(numbers[j],j));diceSh[j].position.set(xx+.045,.018,zz+.044);contactDice[j].position.set(xx,.016,zz);contactDice[j].visible=true;})}
 const clock=new T.Clock(),ray=new T.Raycaster(),floor=new T.Plane(new T.Vector3(0,1,0),0);
 let az=Q,theta=Q,pitch=.571,ang=.571,zoom=1,mag=1,map=false,paused=false,focus=new T.Vector3(),target=new T.Vector3(),move=null;
 let dims={w:0,h:0},elapsed=0,last=-1;
 let oldQuality=quality();
 function resize(){
  if(oldQuality!==quality()){
   oldQuality=quality();
   const tmp=new T.TextureLoader();
   for(const [mat,name] of [[wood,'walnut'],[boardMat,'board']]){
    const file=texname(name);
    tmp.load(file,img=>{
     if(file!==texname(name)){img.dispose();return}
     img.colorSpace=T.SRGBColorSpace;
     img.anisotropy=Math.min(r.capabilities.getMaxAnisotropy(),8);
     const old=mat.map;mat.map=img;delete textures[old.image.src.split('/').pop()];old.dispose();
    })
   }
   if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}
   const newSize=oldQuality?2048:1024;sun.shadow.mapSize.set(newSize,newSize);
  }
  const w=host.clientWidth,h=host.clientHeight;
  if(w<2||h<2)return;
  r.setPixelRatio(Math.min(window.devicePixelRatio||1,(settings.hd?2048:1200)/Math.max(w,h),settings.hd?2.5:1.6));
  r.setSize(w,h,false);camera.aspect=w/h;dims={w,h};camera.updateProjectionMatrix();r.shadowMap.needsUpdate=true;
 }
 function frame(){
  requestAnimationFrame(frame);
  const dt=Math.min(.07,clock.getDelta());
  if(paused||document.hidden)return;
  if(!move && action && last>0 && document.getElementById("splash").hidden && !r.shadowMap.needsUpdate)return;
  elapsed+=dt;
  if(elapsed-last<(settings.hd?.014:.029)&&!move)return;
  const interval=elapsed-last;last=elapsed;
  const k=1-Math.exp(-interval*9);
  theta=mix(theta,az,k);ang=mix(ang,pitch,k);mag=mix(mag,zoom,k);focus.lerp(target,k);
  const {w,h}=dims;if(!w||!h)return;
  const aspect=w/h;
  const base=Math.min(.687,aspect*.365);
  const toTop=clamp((ang-.54)/1.03,0,1);
  const span=mix(base,.612,toTop)*mag;
  const dist=mix(24.8,46,toTop),depth=Math.cos(ang)*dist;
  camera.position.set(Math.sin(theta)*depth,Math.sin(ang)*dist,Math.cos(theta)*depth).add(focus);
  camera.lookAt(focus);
  const offset=mix(.935-base*.54/(1-8.59/24.8*.842),.51,toTop);
  camera.fov=2*Math.atan(8.59/(2*span*dist))/DEG;
  camera.setViewOffset(w,h,-w*Math.max(0,Math.min(.025,(2.06-aspect)*.086))*(1-toTop),(.5-offset)*h,w,h);camera.updateProjectionMatrix();
  table.rotation.y=theta;
  for(let j=0;j<cars.length;j++)cars[j].position.set((((elapsed*(.49+.066*j)+j*1.91)%6.08)-3.04)*(j%2?-1:1),0,(j<3?-.792:.48)+(j%2?-.056:.054));
  wheel.rotation.z=elapsed*.135;
  current.forEach(o=>{o.material.opacity=.82+.16*Math.sin(6*elapsed);o.scale.setScalar(1+.06*Math.sin(6*elapsed))});
  if(move){
   const m=move,t=elapsed-m.start,roll=.91*m.rate,N=m.n[0]+m.n[1];
   if(t<roll){
    const u=t/roll,v=1-u;
    dice.forEach((d,j)=>{
     const a=j?1:-1,from=m.old[j],to=orient(m.n[j],j),f=1-v*v;
     d.position.x=a*(.685+.82*v);d.position.z=(j?4.04:3.89)-.42*v;
     d.position.y=.505+Math.abs(Math.sin(u*Math.PI*2.7))*1.68*Math.pow(v,.65);
     d.quaternion.copy(from).slerp(to,f).multiply(new T.Quaternion().setFromEuler(new T.Euler(f*TAU*2,a*f*TAU,f*TAU)));
     contactDice[j].visible=false;diceSh[j].position.x=d.position.x;diceSh[j].position.z=d.position.z;
    });
    if(u>.36&&!m.knock){m.knock=true;sfx('knock')}
   }else{
    if(!m.rest){m.rest=true;setDice(m.n);m.reveal()}
    // Integrate tile distance instead of rescaling the elapsed time: a speed
    // adjustment during a paused turn must not skip or replay any squares.
    m.travel+=Math.min(interval,t-roll)*settings.pawnSpeed/.143;
    if(m.travel>=N){
     move=null;m.done();
    }else{
     const step=Math.floor(m.travel),v=Math.min(1,(m.travel-step)/.91);
     if(m.last!==step){m.last=step;sfx('hop')}
     const p=pawns[m.i],a=pawnPos((m.from+step)%32,m.i),b=pawnPos((m.from+step+1)%32,m.i);
     const ease=v*v*(3-2*v);
     p.position.set(mix(a[0],b[0],ease),.012+Math.sin(v*Math.PI)*.34,mix(a[1],b[1],ease));
     spots[m.i].position.set(p.position.x,.013,p.position.z);current[m.i].position.copy(spots[m.i].position);
    }
   }
  }
  r.render(scene,camera);
 }
 const pointers=new Map();let dragged=false,startX=0,startY=0,dist0=0;
 const pinch=()=>{const [a,b]=Array.from(pointers.values());return Math.hypot(a[0]-b[0],a[1]-b[1])};
 function home(){az=Q;theta=Q+Math.atan2(Math.sin(theta-Q),Math.cos(theta-Q));pitch=.571;zoom=1;target.set(0,0,0);map=false}
 function hits(x,y){
  const rec=el.getBoundingClientRect();
  ray.setFromCamera(new T.Vector2(2*(x-rec.left)/rec.width-1,1-2*(y-rec.top)/rec.height),camera);
  return ray.ray.intersectPlane(floor,new T.Vector3());
 }
 el.onpointerdown=e=>{
  if(paused)return;
  el.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);
  if(pointers.size===1){startX=e.clientX;startY=e.clientY;dragged=false}
  if(pointers.size===2){dragged=true;dist0=pinch()}
 };
 el.onpointermove=e=>{
  const p=pointers.get(e.pointerId);if(!p||paused)return;
  if(Math.hypot(e.clientX-startX,e.clientY-startY)>6)dragged=true;
  pointers.set(e.pointerId,[e.clientX,e.clientY]);
  if(pointers.size>=2){
   const d=pinch();zoom=clamp(zoom*d/Math.max(dist0,1),.82,2.2);dist0=d;return;
  }
  if(dragged){
   if(map||zoom>1.26){
    const a=hits(p[0],p[1]),b=hits(e.clientX,e.clientY);
    if(a&&b){target.add(a.sub(b));target.x=clamp(target.x,-4,4);target.z=clamp(target.z,-4,4)}
   }else{
    az-=(e.clientX-p[0])/dims.w*4.26;pitch=clamp(pitch+(e.clientY-p[1])/dims.h*1.1,.37,1.1);
   }
  }
 };
 el.onpointercancel=e=>{pointers.delete(e.pointerId);dragged=true};
 el.onpointerup=e=>{
  pointers.delete(e.pointerId);if(dragged||paused||move)return;
  const v=hits(e.clientX,e.clientY);if(!v)return;
  const m=Math.max(Math.abs(v.x),Math.abs(v.z));if(m>6.1||m<4.34)return;
  const k=LAND.map((_,i)=>i).sort((a,b)=>{
   const [x,z]=at(a),[X,Z]=at(b);return (x-v.x)**2+(z-v.z)**2-(X-v.x)**2-(Z-v.z)**2;
  })[0];openCell(k);
 };
 el.ondblclick=()=>{home();if(window.updateMapLabel)updateMapLabel()};
 el.onwheel=e=>{zoom=clamp(zoom*Math.exp(-e.deltaY*.001),.82,2.2);e.preventDefault()};
 function toggleMap(){if(map)home();else{map=true;az=0;theta=Math.atan2(Math.sin(theta),Math.cos(theta));pitch=1.569;zoom=1;target.set(0,0,0)}return map;}
 function roll(n,i,from,rate,reveal,done){home();move={n,i,from,rate,reveal,done,travel:0,start:elapsed,old:dice.map(d=>d.quaternion.clone())};}
 function focusTile(k){const [x,z]=at(k);pitch=.98;az=Math.atan2(x,z);theta=az+Math.atan2(Math.sin(theta-az),Math.cos(theta-az));target.set(x*.55,0,z*.55);zoom=1.21;map=false;}
 el.addEventListener('webglcontextlost',e=>{e.preventDefault();document.getElementById('offline').hidden=false;});
 el.addEventListener('webglcontextrestored',()=>location.reload());
 manager.onLoad=()=>{r.shadowMap.needsUpdate=true;loaded()};
 window.addEventListener('resize',resize);resize();requestAnimationFrame(frame);
 return {cancel:()=>{move=null},update,roll,home,focusTile,resize,toggleMap,get map(){return map},freeze:b=>{paused=b},r};
}
