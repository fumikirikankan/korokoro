{
const $=i=>document.getElementById(i), V3=THREE.Vector3, clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const R=.5, G=22, STEP=.5;
// ---------- セーブ ----------
let save={coins:0,skin:0,own:[0],stars:{},sens:19,mute:false,stage:0,help:'ask'};
try{Object.assign(save,JSON.parse(localStorage.getItem('korokoro')||'{}'))}catch(e){}
const store=()=>{try{localStorage.setItem('korokoro',JSON.stringify(save))}catch(e){}};
save.stage=clamp(save.stage|0,0,LEVELS.length-1);
const unlocked=i=>i===0||LEVELS[i].open||save.stars[i-1]>0;
// ---------- 描画の土台 ----------
let gl;
try{gl=new THREE.WebGLRenderer({canvas:$('c'),antialias:true,alpha:true})}catch(e){
  $('stname').textContent='3Dを表示できません';$('note').hidden=false;$('note').textContent='このブラウザではWebGLが使えないようです。SafariかChromeで開いてください。';$('tilt').hidden=$('touch').hidden=true;throw e}
gl.shadowMap.enabled=true;gl.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene(), cam=new THREE.PerspectiveCamera(60,1,.1,260);
const hemi=new THREE.HemisphereLight('#ffffff','#b9cfe6',1.9), sun=new THREE.DirectionalLight('#fff3dc',2.3);
sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.0006;sun.shadow.normalBias=.03;
Object.assign(sun.shadow.camera,{left:-16,right:16,top:22,bottom:-16,near:1,far:70});
scene.add(hemi,sun,sun.target);
function size(){const w=innerWidth,h=innerHeight;gl.setPixelRatio(Math.min(devicePixelRatio,2));gl.setSize(w,h,false);cam.aspect=w/h;cam.fov=w<h?64:52;cam.updateProjectionMatrix()}
addEventListener('resize',size);size();
const mat=(color,o={})=>new THREE.MeshLambertMaterial({color,...o});
const mesh=(g,m,shadow=1)=>{const x=new THREE.Mesh(g,m);x.castShadow=!!shadow;x.receiveShadow=true;return x};
// ---------- ボールの模様 ----------
const paint=(f)=>{const c=document.createElement('canvas');c.width=256;c.height=128;f(c.getContext('2d'));return c};
const SKINS=[
 {cost:0,draw:x=>['#ff4f38','#fff','#ffd23f','#fff','#1f93ee','#fff'].forEach((c,i)=>{x.fillStyle=c;x.fillRect(i*256/6,0,43,128)})},
 {cost:20,draw:x=>{x.fillStyle='#48b04a';x.fillRect(0,0,256,128);x.strokeStyle='#175c2c';x.lineWidth=11;for(let i=0;i<8;i++){x.beginPath();for(let y=0;y<=128;y+=8)x.lineTo(i*32+16+Math.sin(y*.35+i)*5,y);x.stroke()}}},
 {cost:40,draw:x=>{for(let i=0;i<16;i++)for(let j=0;j<8;j++){x.fillStyle=(i+j)%2?'#17324d':'#fff';x.fillRect(i*16,j*16,16,16)}}},
 {cost:60,draw:x=>{['#f7b267','#f4845f','#ffe0b5','#e76f51','#f7b267','#c8553d','#ffe0b5','#f4845f'].forEach((c,i)=>{x.fillStyle=c;x.fillRect(0,i*16,256,16)});x.fillStyle='#b23a2a';x.beginPath();x.ellipse(90,82,26,11,0,0,7);x.fill()}},
 {cost:90,draw:x=>{x.fillStyle='#ff8ec0';x.fillRect(0,0,256,128);['#fff','#ffd23f','#3cc8c0','#ff4f38'].forEach((c,k)=>{x.fillStyle=c;for(let i=0;i<9;i++){x.beginPath();x.arc((i*61+k*27)%256,16+(i*37+k*31)%100,9,0,7);x.fill()}})}},
 {cost:130,shine:1,draw:x=>{const g=x.createLinearGradient(0,0,0,128);g.addColorStop(0,'#fff3b0');g.addColorStop(.5,'#ffc107');g.addColorStop(1,'#c77d00');x.fillStyle=g;x.fillRect(0,0,256,128);x.fillStyle='#fff8d6';for(let i=0;i<5;i++)x.fillRect(i*51+20,0,9,128)}}];
SKINS.forEach(s=>s.cv=paint(s.draw));
const ball=mesh(new THREE.SphereGeometry(R,32,20),new THREE.MeshPhongMaterial({shininess:70,specular:'#777'}));scene.add(ball);
function setSkin(i){const t=new THREE.CanvasTexture(SKINS[i].cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;ball.material.map?.dispose();ball.material.map=t;ball.material.specular.set(SKINS[i].shine?'#fff':'#777');ball.material.needsUpdate=true}
// ---------- コース生成 ----------
let L=null;
function buildPath(def){
  const p=[],objs=[];let x=0,y=0,z=0,h=0,k=0;
  const put=(q)=>p.push({x,y,z,h,...q});
  for(const g of def.track){
    const len=g.deg?Math.abs(g.deg)*Math.PI/180*g.r:g.len, n=Math.max(2,Math.round(len/STEP)), st=len/n, y0=y, h0=h, s0=k*STEP;
    const q={w:g.w||5,gap:g.gap||0,rail:g.rail||0,mov:g.mov||null,tramp:g.tramp||0,crumb:g.crumb||0,seg:g};
    for(let i=0;i<n;i++){
      const u0=i*st,u1=len-u0,ev=x=>x>=4?1:(x=x/4,x*x*(3-2*x)),env=Math.min(ev(u0),ev(u1));
      put({...q,bk:g.bank?-Math.sign(g.deg)*g.bank*env:0,u:(g.u||0)*env});k++;
      const e=(i+1)/n, hm=h0+(g.deg||0)*Math.PI/180*((i+.5)/n);
      x+=Math.sin(hm)*st;z-=Math.cos(hm)*st;h=h0+(g.deg||0)*Math.PI/180*e;
      y=y0+(g.dy||0)*(g.lin?e:g.kick?e*e:e*e*(3-2*e))+(g.wave?g.wave[0]*(1-Math.cos(2*Math.PI*g.wave[1]*e))/2:0);
    }
    for(const o of g.o||[]){
      const f=n*STEP/len, a={k:o[0],s:s0+o[1]*f,d:o[2]};
      if(o[0]==='c'){for(let i=0;i<o[3];i++)objs.push({k:'c',s:s0+(o[1]+i*o[4])*f,d:o[2]});continue}
      if(o[0]==='push'||o[0]==='pend')Object.assign(a,{amp:o[3],sp:o[4],ph:o[5]});
      if(o[0]==='ring')a.y=o[3];
      if(o[0]==='launch')a.v=o[3];
      if(o[0]==='spin')Object.assign(a,{len:o[3],sp:o[4]});
      objs.push(a);
    }
  }
  put({w:6,gap:0,bk:0,u:0,rail:0,mov:null,seg:def.track.at(-1)});
  const goal=(p.length-1)*STEP-5;
  // ロケットを、平らで何もない場所に点在させる
  const flat=s=>{for(let i=Math.round((s-3)/STEP);i<=(s+3)/STEP;i++){const a=p[i];if(!a||a.gap||a.tramp||a.mov||a.crumb||a.u||a.seg.lin||a.seg.kick||Math.abs(p[i+1].y-a.y)>STEP*.4)return false}
    for(let i=Math.round((s-16)/STEP);i<s/STEP;i++)if(p[i]?.gap)return false; // ジャンプの着地で飛び越えない位置に置く
    return !objs.some(o=>Math.abs(o.s-s)<(o.k==='c'?1.2:o.k==='rocket'?60:3.5))};
  const n=Math.max(1,Math.round(goal/160));
  for(let i=0;i<n;i++){const c=goal*(i+.22)/n;for(let j=0;j<120;j++){const s=c+(j%2?-1:1)*Math.ceil(j/2)*STEP;if(s<13||s>goal-75||!flat(s))continue;
    const w=p[Math.round(s/STEP)].w;objs.push({k:'rocket',s,d:(i%2?-1:1)*Math.max(0,w/2-1.9)});break}}
  // 真上に別の道が重なる場所（らせん）では低く飛ぶため、頭上の高さを調べておく
  p.forEach((a,i)=>{a.roof=1e9;for(let j=0;j<p.length;j+=2){const b=p[j];if(Math.abs(i-j)>16&&b.y>a.y+3&&b.y<a.roof&&Math.hypot(a.x-b.x,a.z-b.z)<b.w/2+4)a.roof=b.y}});
  return {p,objs,goal};
}
const at=(s)=>{const p=L.p,f=clamp(s/STEP,0,p.length-1.001),i=f|0,e=f-i,a=p[i],b=p[i+1];
  return {i,x:a.x+(b.x-a.x)*e,y:a.y+(b.y-a.y)*e,z:a.z+(b.z-a.z)*e,h:a.h+(b.h-a.h)*e,slope:(b.y-a.y)/STEP,bk:a.bk+(b.bk-a.bk)*e,u:a.u+(b.u-a.u)*e,a}};
const rise=(q,d)=>q.bk*d+q.u*d*d; // 横位置dでの路面の高さ（傾き・チューブ）
const place=(o,s,d,y=0)=>{const q=at(s);o.position.set(q.x+Math.cos(q.h)*d,q.y+rise(q,d)+y,q.z+Math.sin(q.h)*d);o.rotation.y=-q.h;return o};
const TH=.7;
function ribbon(def,i0,i1){ // i0..i1 の区間を1枚の帯メッシュにする
  const P=[],C=[],N=[],col=def.col.map(c=>new THREE.Color(c)),p=L.p;
  const pt=(q,d,y)=>[q.x+Math.cos(q.h)*d,q.y+rise(q,d)+y,q.z+Math.sin(q.h)*d];
  const quad=(a,b,c,d,k)=>{const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[d[0]-a[0],d[1]-a[1],d[2]-a[2]];
    let n=new V3(...u).cross(new V3(...v)).normalize();for(const e of[a,b,c,a,c,d]){P.push(...e);C.push(k.r,k.g,k.b);N.push(n.x,n.y,n.z)}};
  const w=p[i0].w,hw=w/2,E=.22,cells=Math.max(2,Math.round((w-2*E)/1.4)),cw=(w-2*E)/cells;
  for(let i=i0;i<i1;i++){const a=p[i],b=p[i+1];
    for(let j=0;j<cells;j++){const d0=-hw+E+j*cw,d1=d0+cw;quad(pt(a,d0,0),pt(a,d1,0),pt(b,d1,0),pt(b,d0,0),col[((i/3|0)+j)%2])}
    for(const sg of[-1,1]){const o=sg*hw,n=sg*(hw-E),r=a.rail?.55:0,l=sg<0;
      const A=pt(a,l?o:n,r),B=pt(a,l?n:o,r),D=pt(b,l?o:n,r),Q=pt(b,l?n:o,r);quad(A,B,Q,D,col[2]);
      if(r){const i0=pt(a,n,0),i1=pt(b,n,0),t0=pt(a,n,r),t1=pt(b,n,r);l?quad(i0,i1,t1,t0,col[2]):quad(i1,i0,t0,t1,col[2])}
      const s0=pt(a,o,r),s1=pt(b,o,r),b0=pt(a,o*.94,-TH),b1=pt(b,o*.94,-TH);l?quad(b0,s0,s1,b1,col[3]):quad(b1,s1,s0,b0,col[3])}
  }
  for(const [q,f] of[[p[i0],1],[p[i1],0]]){for(let j=0;j<4;j++){const l=-hw+j*hw/2,m=l+hw/2,A=pt(q,l,0),B=pt(q,m,0),X=pt(q,l*.94,-TH),Y=pt(q,m*.94,-TH);f?quad(X,Y,B,A,col[3]):quad(Y,X,A,B,col[3])}}
  const g=new THREE.BufferGeometry();for(const [n,a] of[['position',P],['color',C],['normal',N]])g.setAttribute(n,new THREE.Float32BufferAttribute(a,3));
  return mesh(g,new THREE.MeshLambertMaterial({vertexColors:true}),1);
}
function rocketModel(){ // 進行方向（-z）を向いたロケット
  const g=new THREE.Group(),red=mat('#ff4f38'),wh=mat('#ffffff'),X=x=>x.rotateX(-Math.PI/2);
  const body=mesh(X(new THREE.CylinderGeometry(.42,.42,1.5,22)),wh),nose=mesh(X(new THREE.SphereGeometry(.42,22,12,0,Math.PI*2,0,Math.PI/2).scale(1,1.9,1)),red),band=mesh(X(new THREE.CylinderGeometry(.435,.435,.22,22)),mat('#ffd23f')),tail=mesh(X(new THREE.CylinderGeometry(.42,.27,.35,22)),red),noz=mesh(X(new THREE.CylinderGeometry(.2,.32,.24,18)),mat('#2b4a68'));
  nose.position.z=-.75;band.position.z=-.3;tail.position.z=.92;noz.position.z=1.18;g.add(body,nose,band,tail,noz);
  const f=new THREE.Shape();f.moveTo(0,0);f.lineTo(.62,.35);f.lineTo(.62,.85);f.lineTo(0,.62);const fg=new THREE.ExtrudeGeometry(f,{depth:.09,bevelEnabled:false}).translate(0,0,-.045).rotateX(Math.PI/2);
  for(let i=0;i<3;i++){const h=new THREE.Group(),m=mesh(fg,red);m.position.set(.38,0,.3);h.add(m);h.rotation.z=i*Math.PI*2/3-Math.PI/6;g.add(h)}
  const fl=new THREE.Group();for(const [c,w,l] of[['#ff8a1f',.3,1.7],['#ffe14a',.18,1.05]]){const m=new THREE.Mesh(new THREE.ConeGeometry(w,l,16).rotateX(Math.PI/2).translate(0,0,l/2),new THREE.MeshBasicMaterial({color:c}));fl.add(m)}
  fl.position.z=1.25;fl.visible=false;g.add(fl);g.flame=fl;return g}
function trampoline(def,i0,i1){ // 白い枠と、はねると沈む青いマット
  const a=L.p[i0],b=L.p[i1],w=a.w,len=(i1-i0)*STEP,o=new THREE.Group(),g=new THREE.Group(),fr=mat(def.col[3]),wh=mat('#ffffff'),T2=.34;
  g.position.set((a.x+b.x)/2,a.y,(a.z+b.z)/2);g.rotation.y=-a.h;o.add(g);
  for(const sg of[-1,1]){const x=mesh(new THREE.BoxGeometry(T2,.3,len),wh),z=mesh(new THREE.BoxGeometry(w,.3,T2),wh);x.position.set(sg*(w-T2)/2,-.13,0);z.position.set(0,-.13,sg*(len-T2)/2);g.add(x,z);
    for(const q of[-1,1]){const l=mesh(new THREE.CylinderGeometry(.16,.12,2.2,10),fr);l.position.set(sg*(w/2-.3),-1.3,q*(len/2-.3));g.add(l)}}
  const m=new THREE.Group(),bed=mesh(new THREE.BoxGeometry(w-T2*2,.08,len-T2*2),mat('#1846c9'),0),ring=mesh(new THREE.RingGeometry(.75,1.05,32).rotateX(-Math.PI/2),mat('#ffd23f'),0),dotm=mesh(new THREE.CircleGeometry(.34,24).rotateX(-Math.PI/2),mat('#ffd23f'),0);
  bed.position.y=-.05;ring.position.y=dotm.position.y=.012;m.add(bed,ring,dotm);g.add(m);L.tramps.set(a.seg,{m,t:9});return o}
const rnd=(n)=>{let a=n*7919+13;return()=>{a=(a*16807)%2147483647;return a/2147483647}};
const coinG=new THREE.CylinderGeometry(.42,.42,.12,20).rotateX(Math.PI/2), coinM=mat('#ffc91f',{emissive:'#8a5600'});
function checker(){const c=document.createElement('canvas');c.width=128;c.height=32;const x=c.getContext('2d');for(let i=0;i<16;i++)for(let j=0;j<4;j++){x.fillStyle=(i+j)%2?'#17324d':'#fff';x.fillRect(i*8,j*8,8,8)}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
const checkT=checker();
function build(n){
  if(L)L.root.traverse(o=>{if(o.geometry&&o.geometry!==coinG)o.geometry.dispose()}),scene.remove(L.root);
  const def=LEVELS[n];L={n,def,...buildPath(def),root:new THREE.Group(),crumbs:new Map(),tramps:new Map()};scene.add(L.root);
  const [a,b,c]=def.sky;document.body.style.background=`linear-gradient(${a},${b} 42%,${c} 72%)`;
  scene.fog=new THREE.Fog(c,38,150);
  const add=(o)=>(L.root.add(o),o),p=L.p,hot=mat('#ff4f38'),steel=mat('#f4f8fb'),ink=mat('#2b4a68');
  for(let i=0;i<p.length-1;){let j=i;while(j<p.length-1&&p[j].seg===p[i].seg)j++;
    if(!p[i].gap){const m=add(p[i].tramp?trampoline(def,i,j):ribbon(def,i,j));if(p[i].crumb)L.crumbs.set(p[i].seg,{m,t:-1});if(p[i].mov){(L.movers||=[]).push({m,mov:p[i].mov,h:p[i].h})}}i=j}
  const pil=mat(def.col[3]);
  for(let i=8;i<p.length-4;i+=22)if(!p[i].gap&&!p[i].mov&&!p[i].crumb&&!p[i].tramp){const q=p[i];if(p.some((o,j)=>Math.abs(j-i)>16&&o.y<q.y&&Math.hypot(o.x-q.x,o.z-q.z)<o.w/2+1.2))continue;const m=add(mesh(new THREE.CylinderGeometry(.35,.7,60,10),pil,0));m.position.set(q.x,q.y-30-TH,q.z)}
  for(const o of L.objs){
    const g=new THREE.Group();o.g=g;
    if(o.k==='c'){g.add(mesh(coinG,coinM));place(g,o.s,o.d,.75);}
    else if(o.k==='post'){const m=mesh(new THREE.CylinderGeometry(.42,.5,1.5,18),hot);m.position.y=.75;const r=mesh(new THREE.CylinderGeometry(.45,.47,.3,18),steel);r.position.y=1;g.add(m,r);place(g,o.s,o.d)}
    else if(o.k==='push'){const m=mesh(new THREE.BoxGeometry(1.7,1.2,1.1),hot);m.position.y=.7;for(const s of[-1,1]){const e=mesh(new THREE.BoxGeometry(.3,1.36,1.26),steel);e.position.set(s*.85,.7,0);g.add(e)}
      const rail=mesh(new THREE.BoxGeometry(o.amp*2+4,.1,.3),ink,0);place(add(rail),o.s,0,.04);g.add(m);place(g,o.s,0)}
    else if(o.k==='spin'){const m=mesh(new THREE.CapsuleGeometry(.26,o.len*2-.5,6,12).rotateZ(Math.PI/2),hot);m.position.y=.5;const c=mesh(new THREE.CylinderGeometry(.42,.55,1,18),steel);c.position.y=.5;g.add(m,c);for(const s of[-1,1]){const e=mesh(new THREE.SphereGeometry(.36,14,10),steel);e.position.set(s*(o.len-.3),.5,0);g.add(e)}place(g,o.s,o.d)}
    else if(o.k==='pend'){const W=p[Math.round(o.s/STEP)].w/2+.6,H=6;o.H=H;for(const s of[-1,1]){const c=mesh(new THREE.CylinderGeometry(.16,.16,H+1.5,10),ink);c.position.set(s*W,H/2-.75,0);g.add(c)}
      const top=mesh(new THREE.CylinderGeometry(.18,.18,W*2+.3,10).rotateZ(Math.PI/2),ink);top.position.y=H;const arm=new THREE.Group();arm.position.y=H;
      const rod=mesh(new THREE.CylinderGeometry(.07,.07,H-1,8),steel);rod.position.y=-(H-1)/2;const b=mesh(new THREE.SphereGeometry(.85,22,16),hot);b.position.y=-(H-1);arm.add(rod,b);g.add(top,arm);o.arm=arm;place(g,o.s,0)}
    else if(o.k==='boost'){const q=at(o.s);const m=mesh(new THREE.BoxGeometry(2.6,.06,2.6),mat('#17324d'),0);m.position.y=.03;g.add(m);for(let i=0;i<3;i++){const sh=new THREE.Shape();sh.moveTo(-1,-.3);sh.lineTo(0,.35);sh.lineTo(1,-.3);sh.lineTo(1,0);sh.lineTo(0,.65);sh.lineTo(-1,0);const v=new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#ffe14a'}));v.position.set(0,.08,.8-i*.75);g.add(v)}place(g,o.s,o.d)}
    else if(o.k==='rocket'){const m=rocketModel();m.scale.setScalar(.8);m.rotation.x=.5;o.m=m;const h=new THREE.Mesh(new THREE.TorusGeometry(1.25,.09,10,40).rotateX(Math.PI/2),new THREE.MeshBasicMaterial({color:'#ffffff'}));h.position.y=-1.15;g.add(m,h);place(g,o.s,o.d,1.3)}
    else if(o.k==='ring'){o.m=mat('#ffd23f',{emissive:'#9a5b00'});g.add(mesh(new THREE.TorusGeometry(2,.2,12,40),o.m));place(g,o.s,0,o.y+R)}
    else if(o.k==='launch'){const q=at(o.s),W=q.a.w-.5,m=mesh(new THREE.BoxGeometry(W,.08,2.6),hot,0);m.position.y=.06;g.add(m);
      for(let k=-1;k<=1;k++)for(let i=0;i<2;i++){const sh=new THREE.Shape();sh.moveTo(-.6,-.2);sh.lineTo(0,.4);sh.lineTo(.6,-.2);sh.lineTo(.6,.15);sh.lineTo(0,.75);sh.lineTo(-.6,.15);const v=new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#ffffff'}));v.position.set(k*W/3.2,.13,.7-i*1.05);g.add(v)}
      place(g,o.s,0);g.rotation.order='YXZ';g.rotation.x=Math.atan(q.slope);for(const sd of[-1,1]){const pole=mesh(new THREE.CylinderGeometry(.1,.1,3,8),steel);const fl=mesh(new THREE.SphereGeometry(.28,14,10),mat('#ffd23f'));place(add(pole),o.s+.6,sd*(q.a.w/2+.15),1);place(add(fl),o.s+.6,sd*(q.a.w/2+.15),2.6)}}
    else if(o.k==='check'){const W=p[Math.round(o.s/STEP)].w/2-.25;for(const s of[-1,1]){const c=mesh(new THREE.CylinderGeometry(.08,.08,2.6,8),steel);c.position.set(s*W,1.3,0);const f=mesh(new THREE.BoxGeometry(.9,.6,.06),mat('#9db4c6'));f.position.set(s*(W-.5),2.25,0);g.add(c,f);(o.flags||=[]).push(f)}place(g,o.s,0)}
    add(g);
  }
  { // ゴールゲート
    const g=new THREE.Group();for(const s of[-1,1]){const c=mesh(new THREE.CylinderGeometry(.25,.32,4.4,14),hot);c.position.set(s*2.7,2.2,0);const b=mesh(new THREE.SphereGeometry(.42,16,12),mat('#ffd23f'));b.position.set(s*2.7,4.6,0);g.add(c,b)}
    const bn=mesh(new THREE.BoxGeometry(5.4,1.2,.2),new THREE.MeshLambertMaterial({map:checkT}));bn.position.y=3.7;const line=mesh(new THREE.BoxGeometry(5.4,.04,1.2),new THREE.MeshLambertMaterial({map:checkT}),0);line.position.y=.03;g.add(bn,line);place(add(g),L.goal,0)}
  // 雲と浮島
  const r=rnd(n+3),far=(x,z)=>{let m=1e9;for(let i=0;i<p.length;i+=4)m=Math.min(m,Math.hypot(p[i].x-x,p[i].z-z));return m},base=(x,z)=>{let m=1e9;for(let i=0;i<p.length;i+=4)if(Math.hypot(p[i].x-x,p[i].z-z)<48)m=Math.min(m,p[i].y);return m>1e8?-3:m};
  const puff=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,2),mat('#ffffff',{emissive:c,emissiveIntensity:.35}),520);puff.frustumCulled=false;const M=new THREE.Matrix4(),q0=new THREE.Quaternion();let k=0;
  for(let c=0;c<104;c++){const q=p[(r()*p.length)|0],low=c%4,D=low?r()*110-55:(r()<.5?-1:1)*(24+r()*45),x=q.x+Math.cos(q.h)*D+r()*20-10,z=q.z+Math.sin(q.h)*D+r()*20-10,y=low?base(x,z)-14-r()*7:q.y+4+r()*14,sz=low?5+r()*4:1.8+r()*1.6;
    const hide=!low&&far(x,z)<18;for(let i=0;i<5;i++){const f=hide?0:sz*(1-Math.abs(i-2)*.22);M.compose(new V3(x+(i-2)*sz*.8,y+(i%2)*sz*.25,z+(r()-.5)*sz),q0,new V3(f,f*.62,f));puff.setMatrixAt(k++,M)}}
  add(puff);
  const grass=mat('#5fc25a'),rock=mat('#b07a55'),leaf=mat('#2f9e5b'),trunk=mat('#7d5236');
  for(let c=0,m=0;c<70&&m<11;c++){const q=p[(r()*p.length)|0],D=(r()<.5?-1:1)*(15+r()*24),x=q.x+Math.cos(q.h)*D,z=q.z+Math.sin(q.h)*D;if(far(x,z)<13)continue;m++;
    const g=new THREE.Group(),S=2.5+r()*2.5,rk=mesh(new THREE.ConeGeometry(S,S*1.7,8).rotateX(Math.PI),rock,0),gr=mesh(new THREE.CylinderGeometry(S*1.06,S*.98,.7,8),grass,0);rk.position.y=-S*.85-.3;g.add(rk,gr);
    for(let i=0;i<3;i++){const A=r()*6.3,d=S*.6*r(),t=mesh(new THREE.CylinderGeometry(.14,.18,1,6),trunk,0),l=mesh(new THREE.IcosahedronGeometry(.75+r()*.5,1),leaf,0);t.position.set(Math.cos(A)*d,.8,Math.sin(A)*d);l.position.copy(t.position).y=1.8;g.add(t,l)}
    g.position.set(x,q.y-3+r()*5,z);add(g)}
}
const mark=new THREE.Mesh(new THREE.RingGeometry(.3,.5,28).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#17324d',transparent:true,opacity:.65,depthWrite:false}));scene.add(mark);
const trail=new THREE.InstancedMesh(new THREE.SphereGeometry(1,12,8),new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.4,depthWrite:false}),12),tp=[];trail.frustumCulled=false;scene.add(trail);
// ---------- 紙ふぶき ----------
const conf=new THREE.InstancedMesh(new THREE.PlaneGeometry(.22,.32),new THREE.MeshBasicMaterial({side:2}),140);conf.visible=false;conf.frustumCulled=false;scene.add(conf);
const cp=[];for(let i=0;i<140;i++){cp.push({p:new V3(),v:new V3(),r:new THREE.Euler()});conf.setColorAt(i,new THREE.Color(['#ff4f38','#ffd23f','#1f93ee','#fff','#3cc8c0'][i%5]))}
function burst(){const q=at(L.goal);conf.visible=true;cp.forEach((c,i)=>{const s=i%2?1:-1,d=s*2.7;c.p.set(q.x+Math.cos(q.h)*d,q.y+4,q.z+Math.sin(q.h)*d);c.v.set((Math.random()-.5)*8,5+Math.random()*8,(Math.random()-.5)*8);c.r.set(Math.random()*6,Math.random()*6,0)})}
// ---------- 音 ----------
// iPhoneでは、許可画面・着信・アプリの切り替えで音が止まり、「動作中」と表示されたまま無音になることもある。
// そこで、触るたびに状態を確かめ、止まっていれば再開し、怪しいときは作り直す
let ac,roll,stale=false,acT=0,acN=0;
const wake=()=>{if(ac&&ac.state!=='running'&&ac.state!=='closed'&&!document.hidden)ac.resume().catch(()=>{})};
function audio(){
  if(ac&&(stale||ac.state==='closed')){const o=ac;ac=roll=null;o.onstatechange=null;try{o.close?.().catch(()=>{})}catch(e){}}
  stale=false;if(ac){wake();return}
  try{ac=new (window.AudioContext||webkitAudioContext)();const b=ac.createBuffer(1,ac.sampleRate,ac.sampleRate),d=b.getChannelData(0);let l=0;for(let i=0;i<d.length;i++)d[i]=l=l*.96+(Math.random()*2-1)*.12;
  const s=ac.createBufferSource();s.buffer=b;s.loop=true;const f=ac.createBiquadFilter();f.frequency.value=300;roll=ac.createGain();roll.gain.value=0;s.connect(f).connect(roll).connect(ac.destination);s.start();roll.f=f;ac.onstatechange=wake;acT=-1;acN=performance.now();wake()}catch(e){ac=roll=null}}
for(const n of['pointerup','touchend','click','keydown'])addEventListener(n,audio,true);
addEventListener('pageshow',e=>{if(e.persisted)stale=true});
function watchAudio(n){if(!ac||document.hidden)return;if(ac.currentTime!==acT){acT=ac.currentTime;acN=n}else if(n-acN>1500){stale=true;acN=n;wake()}}
function beep(f,to,t=.12,type='sine',v=.18,del=0){if(!ac||save.mute)return;wake();const n=ac.currentTime+del,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f,n);o.frequency.exponentialRampToValueAtTime(to,n+t);g.gain.setValueAtTime(v,n);g.gain.exponentialRampToValueAtTime(.001,n+t);o.connect(g).connect(ac.destination);o.start(n);o.stop(n+t)}
const sfx={coin(){beep(990,990,.07,'square',.06);beep(1320,1320,.16,'square',.06,.07)},bump(v){beep(170,60,.14,'triangle',clamp(v*.05,.08,.4))},fall(){beep(520,90,.6,'sine',.2)},pick(){[523,784,1047,1319].forEach((f,i)=>beep(f,f,.1,'square',.07,i*.07))},ring(){[880,1175,1568].forEach((f,i)=>beep(f,f,.12,'triangle',.18,i*.05))},launch(){beep(140,1100,.55,'sawtooth',.1);beep(90,500,.5,'sine',.3)},lift(){beep(300,760,.5,'sine',.16);beep(450,1140,.5,'sine',.08,.08)},land(){beep(130,40,.3,'triangle',.45)},tramp(){beep(180,720,.28,'sine',.3)},crack(){beep(240,120,.1,'square',.07)},boost(){beep(260,900,.3,'sawtooth',.07)},check(){beep(660,660,.1,'triangle',.2);beep(880,880,.2,'triangle',.2,.1)},goal(){[523,659,784,1047].forEach((f,i)=>beep(f,f,.25,'triangle',.22,i*.12))}};
const buzz=t=>{try{navigator.vibrate?.(t)}catch(e){}};
// ---------- 操作（傾き・指・キー） ----------
let mode='touch',tiltSeen=0,raw=null,zero=null,drag=null;const keys={},inp={x:0,y:0};
function onTilt(e){if(e.beta==null||e.gamma==null)return;tiltSeen=1;
  const b=e.beta*Math.PI/180,g=e.gamma*Math.PI/180,ux=-Math.cos(b)*Math.sin(g),uy=Math.sin(b),uz=Math.cos(b)*Math.cos(g);
  const a=((screen.orientation?.angle??window.orientation)||0)*Math.PI/180,sx=ux*Math.cos(a)-uy*Math.sin(a),sy=ux*Math.sin(a)+uy*Math.cos(a);
  const r={roll:Math.asin(clamp(-sx,-1,1))*57.3,pitch:Math.atan2(sy,uz)*57.3};
  raw=raw?{roll:raw.roll+(r.roll-raw.roll)*.45,pitch:raw.pitch+(((r.pitch-raw.pitch+540)%360)-180)*.45}:r}
const cv=$('c');
cv.addEventListener('pointerdown',e=>{drag={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0};try{cv.setPointerCapture(e.pointerId)}catch(_){}});
cv.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const m=70;drag.dx=e.clientX-drag.x;drag.dy=e.clientY-drag.y;const l=Math.hypot(drag.dx,drag.dy);if(l>m){drag.x+=drag.dx*(1-m/l);drag.y+=drag.dy*(1-m/l);drag.dx*=m/l;drag.dy*=m/l}});
for(const n of['pointerup','pointercancel'])cv.addEventListener(n,()=>drag=null);
const KM={ArrowLeft:'l',a:'l',ArrowRight:'r',d:'r',ArrowUp:'u',w:'u',ArrowDown:'d',s:'d'};
addEventListener('keydown',e=>{if(KM[e.key]){keys[KM[e.key]]=1;if(state==='play')e.preventDefault()}if(e.key==='Escape')state==='play'?pause():state==='pause'&&resume()});
addEventListener('keyup',e=>{if(KM[e.key])keys[KM[e.key]]=0});
const dead=(v,d)=>Math.abs(v)<d?0:Math.sign(v)*(Math.abs(v)-d)/(1-d);
function readInput(){let x=(keys.r||0)-(keys.l||0),y=(keys.u||0)-(keys.d||0);
  if(drag){x=drag.dx/70;y=-drag.dy/70}
  else if(!x&&!y&&mode==='tilt'&&raw&&zero){x=dead(clamp((raw.roll-zero.roll)/save.sens,-1,1),.07);y=dead(clamp((((zero.pitch-raw.pitch+540)%360)-180)/(save.sens*.8),-1,1),.07)}
  const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}inp.x=x;inp.y=y}
// ---------- 物理 ----------
const P=new V3(),Vv=new V3();let S=0,T=0,ground=false,state='menu',run=null,yaw=0,freeze=0,winT=0;
const moff=(m)=>m[0]*Math.sin(T*m[1]);
function spawn(s){const q=at(s);S=s;P.set(q.x,q.y+R+.6,q.z);Vv.set(0,0,0);ground=false;freeze=.35}
function locate(){let best=1e9,bs=S;const c=Math.round(S/STEP),p=L.p;for(let i=Math.max(0,c-7);i<Math.min(p.length-1,c+8);i++){const a=p[i],b=p[i+1],dx=b.x-a.x,dz=b.z-a.z,e=clamp(((P.x-a.x)*dx+(P.z-a.z)*dz)/(dx*dx+dz*dz),0,1),D=(P.x-a.x-dx*e)**2+(P.z-a.z-dz*e)**2;if(D<best)best=D,bs=(i+e)*STEP}return bs}
// ---------- おたすけ ----------
// 同じ区間で3回落ちたら、手助けするかを聞く。回数は「最初から」でも引き継ぐ
const ASK=3,fails={},fkey=()=>L.n+':'+Math.round(run.check);
const rk3=rocketModel(),rkOut={t:9,v:new V3()};rk3.visible=false;scene.add(rk3);
const bubble=new THREE.Mesh(new THREE.SphereGeometry(.82,28,20),new THREE.MeshPhongMaterial({color:'#bff3ff',transparent:true,opacity:.34,shininess:120,specular:'#ffffff',depthWrite:false}));bubble.visible=false;scene.add(bubble);
function setAssist(v){run.assist=v?1:0;if(v)L.crumbs.forEach(c=>c.t=-1)}
function rescue(d){ // 落ちたボールを泡で持ち上げ、同じ場所か穴の向こう側へ運ぶ
  const p=L.p;let i=clamp(Math.floor(S/STEP),0,p.length-1),s1=S;const g0=p[i].seg;
  if(p[i].gap||p[i].tramp){while(i<p.length-1&&(p[i].gap||p[i].seg===g0))i++;s1=i*STEP+(p[i].tramp?p[i].seg.len/2:1.6)}
  run.res={t:0,s0:S,s1:Math.min(s1,L.goal+1),d0:d,y0:P.y,dur:1+Math.min(1.4,(s1-S)*.05)};run.hop=run.fly=0;ground=false;sfx.lift()}
function carry(dt){const c=run.res;c.t=Math.min(1,c.t+dt/c.dur);const e=c.t*c.t*(3-2*c.t),u=1-(1-c.t)**3;S=c.s0+(c.s1-c.s0)*e;
  const q=at(S),z=at(c.s1),o=z.a.mov?moff(z.a.mov):0,d=c.d0*(1-e)+o*e,x=P.x,zz=P.z;P.set(q.x+Math.cos(q.h)*d,c.y0+(z.y+rise(z,o)+R+.25-c.y0)*u+Math.sin(Math.PI*c.t)*2.6,q.z+Math.sin(q.h)*d);
  Vv.set((P.x-x)/dt*.4,0,(P.z-zz)/dt*.4);if(c.t>=1){Vv.set(0,0,0);run.res=null}}
// ---------- ロケット ----------
const CHARGE=35,FLY=5,CRUISE=14; // 満タンまでに走る距離(m)、飛ぶ秒数、飛ぶ速さ
function grab(o){o.dead=1;o.g.visible=false;sfx.pick();buzz([20,30,20]);if(run.rk){if(!run.rk.on)run.rk.f=Math.min(1,run.rk.f+.5);say('ねんりょう アップ！',1.1);return}
  run.rk={f:0,on:0,t:0,H:0,land:0};rkOut.t=9;say('ロケット ゲット！',1.6,'はしって ねんりょうを ためよう')}
function charge(m){const r=run.rk;if(r.f<1)r.f=Math.min(1,r.f+m/CHARGE);if(r.f>=1&&S<L.goal-34){r.on=1;r.t=0;r.land=0;r.H=0;run.hop=run.fly=0;ground=false;Vv.y=5;say('はっしゃ！',1);sfx.launch();buzz([40,30,60])}}
function landable(){ // これから降りる先に、穴や動く床、しかけがないか
  const far=run.rk.t<FLY?20:13; // 5秒を過ぎたら、短い足場にも素早く降りる
  for(let x=2;x<=far;x+=STEP){const a=at(S+x).a;if(a.gap||a.tramp||a.mov||a.crumb)return false}
  return run.rk.t>FLY+1.5||!L.objs.some(o=>['push','spin','pend','post'].includes(o.k)&&o.s>S+3&&o.s<S+far+2)}
function flyStep(dt){const r=run.rk,play=state==='play';r.t+=dt;if(play)run.time+=dt;ground=false;run.was=false;
  const h0=at(S).h;S=locate();const q=at(S),dh=q.h-h0,c=Math.cos(dh),e=Math.sin(dh),x0=Vv.x;Vv.x=x0*c-Vv.z*e;Vv.z=x0*e+Vv.z*c; // コースに沿って自動で曲がる
  const sn=Math.sin(q.h),cs=Math.cos(q.h),hw=q.a.w/2,near=S>L.goal-24;let d=(P.x-q.x)*cs+(P.z-q.z)*sn,vs=Vv.x*sn-Vv.z*cs,vd=Vv.x*cs+Vv.z*sn;
  if(!r.land&&(near||(r.t>FLY-.8&&landable())))r.land=r.t<FLY?1:1.6;
  const want=S>L.goal+1?0:near?5:r.land?8/r.land:CRUISE+(play?inp.y*3.5:0);vs+=(want-vs)*(1-Math.exp(-dt*(S>L.goal?5:r.land?2.2*r.land:2.2)));
  const lim=r.land?Math.max(.3,hw-1.1):hw+2.5;vd+=(play?inp.x:0)*24*dt;if(Math.abs(d)>lim)vd-=(d-Math.sign(d)*lim)*(r.land?16:9)*dt;if(r.land||run.assist)vd-=d*3*dt;vd*=Math.exp(-dt*2.6);
  const solid=!q.a.gap&&!q.a.mov&&!q.a.tramp&&!q.a.crumb,floor=q.y+rise(q,clamp(d,-hw,hw)),max=Math.min(7,Math.max(2.8,q.a.roof-q.y-8));
  if(r.land){r.H=Math.max(solid?0:2.5,Math.min(r.H,max)-(solid?6.5*r.land*dt:0))}else r.H+=(max-r.H)*(1-Math.exp(-dt*2.4));
  const base=r.land?floor:Math.max(floor,at(S+3).y,at(S+6).y),vy=clamp(q.slope*vs+(base+R+r.H-P.y)*3.2,-16,14);Vv.y+=(vy-Vv.y)*(1-Math.exp(-dt*7));
  Vv.x=sn*vs+cs*vd;Vv.z=-cs*vs+sn*vd;P.addScaledVector(Vv,dt);if(solid&&Math.abs(d)<hw&&P.y<floor+R)P.y=floor+R;
  for(const o of L.objs){if(o.dead||o.got||Math.abs(o.s-S)>3)continue; // 下にあるコイン・輪・旗も取れる
    if(o.k==='c'&&Math.abs(o.d-d)<7){o.got=.001;run.coins++;sfx.coin()}
    else if(o.k==='ring'&&!o.on){o.on=.001;run.coins+=3;sfx.ring()}
    else if(o.k==='check'&&!o.on&&S>o.s)passFlag(o)}
  if(r.land&&solid&&Math.abs(d)<hw-.1&&r.H<=0&&P.y<floor+R+.35){run.rk=null;Vv.y=Math.min(0,q.slope*vs);rkOut.t=0;rkOut.v.set(sn*10,9,-cs*10);sfx.bump(3);if(play)say('ちゃくち！',.9)}
  if(play&&S>=L.goal)won()}
function passFlag(o){o.on=1;delete fails[fkey()];run.check=o.s;o.flags.forEach(f=>f.material.color.set('#ff4f38'));sfx.check();say('チェックポイント',1)}
function step(dt){
  const rate=run.assist?.45:1,dT=dt*rate;
  T+=dT;for(const c of L.crumbs.values())if(c.t>=0&&!run.assist)c.t+=dt;for(const c of L.tramps.values())c.t+=dt;
  if(freeze>0){freeze-=dt;return}
  if(run.res){carry(dt);run.time+=dt;return}
  if(run.rk?.on){flyStep(dt);return}
  const h0=at(S).h;S=locate();let q=at(S);const sn=Math.sin(q.h),cs=Math.cos(q.h);
  { // カーブではボールの向きを少しだけコースに合わせる
    const dh=(q.h-h0)*.55,c=Math.cos(dh),s=Math.sin(dh),x=Vv.x;if(ground){Vv.x=x*c-Vv.z*s;Vv.z=x*s+Vv.z*c}}
  let d=(P.x-q.x)*cs+(P.z-q.z)*sn, vs=Vv.x*sn-Vv.z*cs, vd=Vv.x*cs+Vv.z*sn;
  const ice=L.def.ice&&ground?.45:1,k=ground?1:run.hop?1.3:run.fly?.5:.35,ky=!ground&&run.fly?.15:k,ix=state==='won'?0:inp.x,iy=state==='won'?0:inp.y;
  vs+=(iy*13*ky-(ground?G*.55*q.slope:0))*dt;vd+=(ix*14*k-(ground?G*.55*(q.bk+2*q.u*d):0))*dt;
  if(ground){vs*=Math.exp(-dt*(1.05+(Math.abs(iy)<.05?.7:0)+(state==='won'?2.5:0))*ice);vd*=Math.exp(-dt*(1.9+(Math.abs(ix)<.05?1:0))*ice)}
  else if(run.hop){vs*=Math.exp(-dt*.8);vd*=Math.exp(-dt*1.1)}
  const a=q.a,off=a.mov?moff(a.mov):0,hw=a.w/2;
  if(ground&&a.mov){const o=a.mov[0]*Math.sin((T-dT)*a.mov[1]);d+=off-o}
  if(run.assist){ // 真ん中へやさしく寄せ、ふちでは見えない壁で止める
    vd+=(off-d)*(ground?5:2.2)*(1-.6*Math.abs(ix))*dt;const lim=Math.max(.1,hw-R*.8),x=d-off;
    if(!a.gap&&P.y>q.y+rise(q,d)-.4&&Math.abs(x)>lim){d-=Math.sign(x)*Math.min(Math.abs(x)-lim,9*dt);if(vd*x>0)vd*=-.2}}
  if(a.rail&&P.y>q.y-.3&&P.y<q.y+1.3&&Math.abs(d)<hw+.4){const lim=hw-.22-R;if(Math.abs(d)>lim){d=Math.sign(d)*lim;if(vd*d>0){if(Math.abs(vd)>3)sfx.bump(Math.abs(vd)*.5);vd*=-.35}}}
  // しかけ
  for(const o of L.objs){if(o.dead||o.got||Math.abs(o.s-S)>4)continue;const ds=S-o.s,oq=at(o.s),y=P.y-oq.y-rise(oq,o.d||0);
    let ns=0,nd=0,pen=0,ovs=0,ovd=0;
    const circ=(cs,cd,r)=>{const x=S-cs,z=d-cd,l=Math.hypot(x,z)||1e-4;if(l<r+R){ns=x/l;nd=z/l;pen=r+R-l}};
    if(o.k==='c'){if(ds*ds+(d-o.d)**2<1.1&&Math.abs(y-.7)<1.3){o.dead=1;o.g.visible=false;run.coins++;sfx.coin();buzz(10)}continue}
    if(o.k==='check'){if(ds>0&&!o.on&&ground)passFlag(o);continue}
    if(o.k==='rocket'){if(ds*ds+(d-o.d)**2<(run.assist?5:1.9)&&Math.abs(y-.7)<1.8)grab(o);continue}
    if(o.k==='ring'){if(!o.on&&Math.abs(ds)<.6&&Math.abs(d)<2.3&&Math.abs(y-R-o.y)<2.4){o.on=.001;run.coins+=3;sfx.ring();buzz(20)}continue}
    if(o.k==='launch'){if(ground&&Math.abs(ds)<1.4){vs=o.v;if(!run.fly){run.fly=1;run.from=o.s+1.3;sfx.launch();buzz(40)}}continue}
    if(o.k==='boost'){if(ground&&Math.abs(ds)<1.5&&Math.abs(d-o.d)<1.5){if(!o.hot)sfx.boost();o.hot=1;vs=Math.max(vs,14.5)}else o.hot=0;continue}
    if(y>2.1)continue;
    if(o.k==='post')circ(o.s,o.d,.45);
    else if(o.k==='push'){const c=o.amp*Math.sin(T*o.sp+o.ph);ovd=rate*o.amp*o.sp*Math.cos(T*o.sp+o.ph);const x=clamp(ds,-.6,.6),z=clamp(d-c,-1,1),l=Math.hypot(ds-x,d-c-z);if(l<R){if(l>1e-4){ns=(ds-x)/l;nd=(d-c-z)/l;pen=R-l}else{nd=Math.sign(d-c)||1;pen=R+1-Math.abs(d-c)}}}
    else if(o.k==='spin'){const A=T*o.sp,ud=Math.cos(A),us=-Math.sin(A)*-1,e=clamp(ds*us+(d-o.d)*ud,-(o.len-.2),o.len-.2);circ(o.s+us*e,o.d+ud*e,.3);if(pen){ovs=rate*Math.cos(A)*o.sp*e;ovd=-rate*Math.sin(A)*o.sp*e}else circ(o.s,o.d,.5)}
    else if(o.k==='pend'){const A=o.amp/5*Math.sin(T*o.sp+o.ph),c=5*Math.sin(A),yy=o.H-5*Math.cos(A);ovd=rate*o.amp*o.sp*Math.cos(T*o.sp+o.ph);const z=y-yy,r2=(.85+R)**2-z*z;if(r2>0)circ(o.s,c,Math.sqrt(r2)-R)}
    if(pen>0){S+=ns*pen;d+=nd*pen;const vn=(vs-ovs)*ns+(vd-ovd)*nd;if(vn<0){vs-=1.55*vn*ns;vd-=1.55*vn*nd;if(vn<-1.5){sfx.bump(-vn);buzz(20)}}}
  }
  q=at(S);const s2=Math.sin(q.h),c2=Math.cos(q.h);
  const old=at(locate());P.x=q.x+c2*d+(S>=(L.p.length-1)*STEP-.01?(P.x-old.x-c2*((P.x-old.x)*c2+(P.z-old.z)*s2)):0);P.z=q.z+s2*d+(S>=(L.p.length-1)*STEP-.01?(P.z-old.z-s2*((P.x-old.x)*c2+(P.z-old.z)*s2)):0);
  Vv.x=s2*vs+c2*vd;Vv.z=-c2*vs+s2*vd;Vv.y-=G*dt;
  P.x+=Vv.x*dt;P.z+=Vv.z*dt;P.y+=Vv.y*dt;
  // 床
  const s3=S+vs*dt,g=at(s3),dn=d+vd*dt,o2=g.a.mov?moff(g.a.mov):0,inside=s3>=-.2&&s3<=(L.p.length-1)*STEP+.1&&!g.a.gap&&!(g.a.crumb&&L.crumbs.get(g.a.seg).t>g.a.crumb)&&Math.abs(dn-o2)<=g.a.w/2+.05;
  const top=g.y+rise(g,dn)+R;ground=false;
  // 床の正面にぶつかったら、すり抜けずにはね返る
  if(inside&&a.gap&&vs>0&&P.y<=top-.75&&P.y>g.y-TH-.2){P.x-=Vv.x*dt*2;P.z-=Vv.z*dt*2;const v=vs*1.3;Vv.x-=s2*v;Vv.z+=c2*v;sfx.bump(vs*.6)}
  else   if(inside&&P.y<=top+(run.was?.05:0)&&P.y>top-.75){const vf=g.slope*vs+(g.bk+2*g.u*dn)*vd,imp=vf-Vv.y;P.y=top;ground=true;
    if(run.fly&&S>run.from+3){run.fly=0;shake=1;sfx.land();buzz(50);say(`${Math.round(S-run.from)}m ジャンプ！`,1.3)}
    if(g.a.tramp){Vv.y=g.a.tramp;ground=false;run.hop=1;L.tramps.get(g.a.seg).t=0;sfx.tramp();buzz(15)}else if(run.hop=0,g.a.crumb&&L.crumbs.get(g.a.seg).t<0&&(L.crumbs.get(g.a.seg).t=0,sfx.crack()),imp>5){Vv.y=vf+imp*.25;sfx.bump(imp*.6);ground=false}else Vv.y=Math.max(Vv.y,vf)}
  run.was=ground;if(ground&&run.rk&&state==='play')charge(Math.hypot(vs,vd)*dt);
  if(run.assist&&state==='play'&&P.y<g.y+rise(g,clamp(dn,-g.a.w/2,g.a.w/2))-2.2)rescue(dn);
  else if(P.y<g.y-9){fell()}
  if(state==='play'){run.time+=dt;if(S>=L.goal&&P.y>g.y-.5)won()}
}
function fell(){if(state==='won')return;run.falls++;run.hop=0;run.fly=0;L.crumbs.forEach(c=>c.t=-1);sfx.fall();buzz(60);spawn(run.check);snap();say('もう一回！',.9);
  const k=fkey();fails[k]=(fails[k]||0)+1;if(save.help==='ask'&&!run.assist&&fails[k]>=ASK){fails[k]=0;ask()}}
const nextFlag=()=>L.objs.find(o=>o.k==='check'&&o.s>run.check+.5);
function ask(){state='pause';msgT=0;$('msg').textContent='';drag=null;$('skip').textContent=nextFlag()?'つぎの はたまで とばす':'ゴールの まえまで とばす';show('ask')}
function skip(){const o=nextFlag();delete fails[fkey()];L.objs.forEach(c=>{if(c.k==='check'&&(!o||c.s<=o.s)){c.on=1;c.flags.forEach(f=>f.material.color.set('#ff4f38'))}});run.check=o?o.s:L.goal-2.5;run.hop=run.fly=0;spawn(run.check);snap();sfx.check();resume()}
// ---------- 進行 ----------
let msgT=0;
function say(t,sec=1,small){const m=$('msg');m.textContent=t;if(small){const s=document.createElement('small');s.textContent=small;m.append(s)}msgT=sec}
const show=(id)=>{for(const i of['menu','hud','psheet','win','ask'])$(i).hidden=i!==id&&!(i==='hud'&&id!=='menu')};
function begin(){build(save.stage);run={coins:0,falls:0,time:0,check:2,total:L.objs.reduce((n,o)=>n+(o.k==='c'?1:o.k==='ring'?3:0),0)};T=0;setAssist(save.help==='on');spawn(2);snap();conf.visible=false;state='ready';ready=1.5;drag=null;show('hud');
  say(L.def.name,1.5,mode==='tilt'?'楽な角度で持ってください':'画面をなぞると、その方向へ転がります')}
let ready=0;
function pause(){if(state!=='play'&&state!=='ready')return;state='pause';$('tiltset').hidden=mode!=='tilt';drawSet();show('psheet')}
function resume(){show('hud');state='ready';ready=1;say('いくよ',1,mode==='tilt'?'いまの角度が基準になります':'')}
function menu(){state='menu';save.stage=clamp(save.stage,0,LEVELS.length-1);build(save.stage);run={coins:0,falls:0,time:0,check:7};T=0;spawn(7);P.y=at(7).y+R;conf.visible=false;show('menu');drawMenu()}
function won(){state='won';winT=1.7;sfx.goal();buzz([30,40,60]);burst();say('ゴール！',1.6);
  const st=1+(run.falls===0)+(run.coins===run.total);run.st=st;save.coins+=run.coins;delete fails[fkey()];save.stars[L.n]=Math.max(save.stars[L.n]||0,st);store()}
const stars=(n)=>{const f=document.createDocumentFragment();for(let i=0;i<3;i++){const e=document.createElement(i<n?'b':'span');e.textContent='★';f.append(e)}return f};
function winSheet(){$('wstars').replaceChildren(stars(run.st));
  $('wlist').replaceChildren(...[['ゴールした','★'],[`落ちた回数 ${run.falls}`,run.falls?'':'★'],[`コイン ${run.coins} / ${run.total}`,run.coins===run.total?'★':''],[`タイム ${run.time.toFixed(1)}秒`,'']].map(([a,b])=>{const l=document.createElement('li'),x=document.createElement('span'),y=document.createElement('span');x.textContent=a;y.textContent=b;y.style.color='#e58a00';l.append(x,y);return l}));
  $('next').hidden=L.n>=LEVELS.length-1;show('win')}
function drawMenu(){$('stname').textContent=LEVELS[save.stage].name;$('bank').textContent=save.coins;
  $('stages').replaceChildren(...LEVELS.map((l,i)=>{const b=document.createElement('button');b.id='st'+i;b.textContent=i+1;b.setAttribute('aria-label',`ステージ${i+1} ${l.name}`);b.setAttribute('aria-pressed',i===save.stage);b.disabled=!unlocked(i);const s=document.createElement('span');s.className='stars';s.append(stars(save.stars[i]||0));b.append(s);b.onclick=()=>{save.stage=i;store();menu()};return b}));
  $('skins').replaceChildren(...SKINS.map((k,i)=>{const b=document.createElement('button'),own=save.own.includes(i);b.className=own?'':'lock';b.setAttribute('aria-label',own?`ボール${i+1}`:`ボール${i+1}、コイン${k.cost}枚`);b.setAttribute('aria-pressed',i===save.skin);
    const c=document.createElement('canvas');c.width=c.height=72;c.getContext('2d').drawImage(k.cv,0,0,128,128,0,0,72,72);b.append(c);if(!own){const s=document.createElement('span');s.textContent=k.cost;b.append(s)}
    b.onclick=()=>{if(!own){if(save.coins<k.cost){note(`このボールはコイン${k.cost}枚でもらえます（あと${k.cost-save.coins}枚）`);return}save.coins-=k.cost;save.own.push(i);audio();sfx.check()}save.skin=i;setSkin(i);store();drawMenu()};return b}))}
function note(t){$('note').hidden=!t;$('note').textContent=t}
const NOTILT='この画面では傾きセンサーが使えません。このページをSafariかChromeで開くと、傾けて遊べます。いまは指で操作できます。';
let perms=null;
(async()=>{try{perms=await window.claude?.use?.('permissions');const st=await perms?.state?.('motion');if(st==='unavailable'){note(NOTILT);$('tilt').hidden=true;$('touch').className='go'}}catch(e){}})();
async function startTilt(){audio();note('');
  try{const D=window.DeviceMotionEvent,O=window.DeviceOrientationEvent;
    // iOSはタップ直後に許可を求める必要がある
    const ask=async()=>{const f=O?.requestPermission?O:D?.requestPermission?D:null;return f?await f.requestPermission():'granted'};
    let r;try{r=await ask()}catch(e){r='error'}
    if(r!=='granted'&&perms?.request){await perms.request(['motion']);try{r=await ask()}catch(e){note('許可できました。もう一度「傾けてスタート」を押してください。');return}}
    else if(perms?.request&&!tiltSeen){try{await perms.request(['motion'])}catch(e){}}
    if(r==='denied'){note('傾きセンサーが許可されませんでした。ページを開き直して許可するか、指で遊んでください。');return}
    addEventListener('deviceorientation',onTilt);
    for(let i=0;i<14&&!tiltSeen;i++)await new Promise(r=>setTimeout(r,100));
  }catch(e){}
  if(!tiltSeen){note(NOTILT);return}
  if(ac&&ac.state!=='running'){stale=true;audio()}
  mode='tilt';begin();
  setTimeout(()=>{if(!save.mute&&ac&&ac.state!=='running'&&state!=='menu'){stale=true;say('がめんを 1かい さわると 音が出るよ',2.5)}},1700)}
$('tilt').onclick=startTilt;$('touch').onclick=()=>{audio();mode='touch';begin()};
$('pause').onclick=pause;$('resume').onclick=()=>{audio();resume()};$('retry').onclick=$('again').onclick=begin;$('home').onclick=$('home2').onclick=menu;
$('next').onclick=()=>{save.stage=Math.min(L.n+1,LEVELS.length-1);store();begin()};
const drawSet=()=>{for(const b of $('sens').children)b.setAttribute('aria-pressed',+b.dataset.v===save.sens);for(const b of $('help').children)b.setAttribute('aria-pressed',b.dataset.h===(run?.assist?'on':save.help));$('mute').textContent=save.mute?'音を出す':'音を消す';$('snd').textContent=save.mute?'音 オフ':'音 オン';$('snd').setAttribute('aria-pressed',!save.mute)};
$('sens').onclick=e=>{const v=+e.target.dataset?.v;if(v){save.sens=v;store();drawSet()}};$('help').onclick=e=>{const v=e.target.dataset?.h;if(v){save.help=v;setAssist(v==='on');store();drawSet()}};
$('yes').onclick=()=>{audio();setAssist(1);resume();say('おたすけモード',1.2,'あわが ボールを まもるよ')};$('skip').onclick=()=>{audio();skip()};$('no').onclick=()=>{audio();resume()};
$('mute').onclick=$('snd').onclick=()=>{save.mute=!save.mute;store();drawSet();audio();if(!save.mute)sfx.check()};drawSet();
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();stale=true;if(roll)roll.gain.value=0}else{acN=performance.now();wake()}});
// ---------- カメラと毎フレームの描画 ----------
const camP=new V3(),look=new V3(),Q=new THREE.Quaternion(),ax=new V3();let lookY=0,camY=0,aimY=0,fov=0,shake=0,back=0;const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
function snap(){yaw=at(S+3).h;lookY=at(S).y;fov=0;camera(1)}
function camera(k){const q=at(S+3.5);yaw+=(q.h-yaw)*k;lookY+=(Math.max(P.y-R,at(S).y-3)-lookY)*k*(run?.hop?.45:1);const wide=innerWidth>innerHeight,D=(wide?8:8.6)+(back+=((run?.fly?3.2:run?.rk?.on?3.6:0)-back)*k*.7),H=wide?4.4:5.6;
  const kk=k===1?1:Math.min(1,k*1.6);camY+=(Math.max(lookY+H,at(S-D).y+3.4)-camY)*kk;aimY+=(clamp(at(S+5).y,lookY-6,lookY+4)+.6-aimY)*k;
  const f=(innerWidth<innerHeight?64:52)+clamp(Math.hypot(Vv.x,Vv.z)-9,0,10)*1.5;fov=fov&&k<1?fov+(f-fov)*k*.6:f;if(Math.abs(cam.fov-fov)>.05){cam.fov=fov;cam.updateProjectionMatrix()}
  if(state==='menu'){const a=T*.12+.5;cam.position.set(P.x+Math.sin(a)*3.6,P.y+1.5,P.z+Math.cos(a)*3.6);cam.up.set(0,1,0);cam.lookAt(P.x,P.y-(wide?0:.55),P.z);return}
  const s=Math.sin(yaw),c=Math.cos(yaw);camP.set(P.x-s*D,camY,P.z+c*D);cam.position.copy(camP);if(shake>.02&&!calm){cam.position.y+=Math.sin(T*70)*.28*shake;shake*=.9}look.set(P.x+s*4.5,aimY,P.z-c*4.5);const r=inp.x*.045;cam.up.set(c*r,1,s*r);cam.lookAt(look)}
function drawRocket(dt){const r=run.rk,play=state!=='menu';if(rkOut.t<1.4&&state!=='pause')rkOut.t+=dt;rk3.visible=play&&(!!r||rkOut.t<1.4);if(!rk3.visible)return;
  const h=at(S+1).h,sn=Math.sin(h),cs=Math.cos(h),fl=rk3.flame,j=.85+Math.random()*.3;rk3.rotation.order='YXZ';
  if(!r){rkOut.v.y+=16*dt;rk3.position.addScaledVector(rkOut.v,dt);rk3.rotation.x+=(1.2-rk3.rotation.x)*dt*4;fl.visible=true;fl.scale.set(j,j,j);return} // 着地後、ロケットだけ飛んでいく
  const k=clamp(r.on?r.t*4:0,0,1),up=clamp(Vv.y*.045,-.4,.55),z=.5+k*.75; // 背中 → 足元へ
  rk3.scale.setScalar(z);rk3.rotation.set(.55*(1-k)+up*k,-h,-inp.x*.45*k);
  rk3.position.set(P.x-sn*.62*(1-k),P.y+.52*(1-k)-(R+.5)*k,P.z+cs*.62*(1-k));
  fl.visible=!!r.on||r.f>.55;const p=r.on?(r.land?.6:1.1):(r.f-.5)*.7;fl.scale.set(p*j,p*j,p*j*1.1)}
function draw(dt){
  if(state==='menu')T+=dt;
  for(const m of L.movers||[]){const o=moff(m.mov);m.m.position.set(Math.cos(m.h)*o,0,Math.sin(m.h)*o)}
  L.crumbs.forEach((c,g)=>{const e=c.t-g.crumb;c.m.visible=e<1.6;c.m.position.set(c.t>0&&e<0?Math.sin(T*55)*.05:0,e>0?-11*e*e:0,0)});
  L.tramps.forEach(c=>{c.m.position.y=c.t<1.2?-.3*Math.exp(-c.t*4)*Math.cos(c.t*20):0});
  {const q=at(S),d=(P.x-q.x)*Math.cos(q.h)+(P.z-q.z)*Math.sin(q.h),o=q.a.mov?moff(q.a.mov):0,my=q.y+rise(q,d);mark.visible=state!=='menu'&&!ground&&P.y-R-my>.25&&!q.a.gap&&Math.abs(d-o)<q.a.w/2;if(mark.visible)mark.position.set(P.x,my+.05,P.z)}
  { // 飛んでいる間と高速時の残像
    const on=state==='play'&&(run.fly||run.rk?.on||Math.hypot(Vv.x,Vv.z)>15);if(state!=='pause'){tp.unshift({x:P.x,y:P.y,z:P.z,on});tp.length=Math.min(tp.length,24)}
    const M=new THREE.Matrix4();for(let i=0;i<12;i++){const q=tp[i*2+1],z=q&&q.on&&state!=='menu'?.42*(1-i/12):0;M.makeScale(z,z,z);if(q)M.setPosition(q.x,q.y,q.z);trail.setMatrixAt(i,M)}trail.instanceMatrix.needsUpdate=true}
  drawRocket(dt);
  for(const o of L.objs){if(o.dead)continue;
    if(o.got){if(state!=='pause')o.got+=dt;o.g.position.lerp(P,1-Math.exp(-dt*14));if(o.got>.32)o.dead=1,o.g.visible=false;continue}
    if(o.k==='rocket'){o.m.rotation.y=T*1.6;o.m.position.y=Math.sin(T*2.4)*.16;continue}
    if(o.k==='ring'){if(o.on){o.on+=dt;const z=1+o.on*2.5;o.g.scale.set(z,z,z);if(o.on>.35)o.dead=1,o.g.visible=false}else o.g.rotation.z=T}
    if(o.k==='c')o.g.rotation.y=T*2.6+o.s*.4;
    else if(o.k==='push')place(o.g,o.s,o.amp*Math.sin(T*o.sp+o.ph));
    else if(o.k==='spin')o.g.rotation.y=-at(o.s).h+T*o.sp;
    else if(o.k==='pend'){o.g.visible=S-o.s<1.6;o.arm.rotation.z=o.amp/5*Math.sin(T*o.sp+o.ph)}}
  ball.position.copy(P);bubble.visible=!!run.assist&&state!=='menu';if(bubble.visible){const z=run.res?1.25:1+Math.sin(performance.now()/260)*.03;bubble.position.copy(P);bubble.scale.set(z,z,z)}const v=Math.hypot(Vv.x,Vv.z);if(v>.01&&freeze<=0&&state!=='menu'&&state!=='pause'&&!run.rk?.on){ax.set(-Vv.z,0,Vv.x).multiplyScalar(-1/v);Q.setFromAxisAngle(ax,v*dt/R);ball.quaternion.premultiply(Q)}
  camera(1-Math.exp(-dt*4.5));
  sun.target.position.copy(P);sun.position.set(P.x-9,P.y+24,P.z+7);
  if(conf.visible){const M=new THREE.Matrix4(),e=new V3(1,1,1),q=new THREE.Quaternion();cp.forEach((c,i)=>{c.v.y-=9*dt;c.v.multiplyScalar(Math.exp(-dt*.9));c.p.addScaledVector(c.v,dt);c.r.x+=dt*5;c.r.y+=dt*3;conf.setMatrixAt(i,M.compose(c.p,q.setFromEuler(c.r),e))});conf.instanceMatrix.needsUpdate=true}
  if(msgT>0){msgT-=dt;if(msgT<=0)$('msg').textContent=''}
  if(!$('hud').hidden){$('prog').style.width=clamp(S/L.goal*100,0,100)+'%';$('coins').textContent=run.coins;const rk=run.rk;$('fuel').hidden=!rk;if(rk){const f=rk.on?clamp(1-rk.t/FLY,0,1):rk.f;$('fuelb').style.width=f*100+'%';$('fuel').className=rk.on?'on':'';$('fuelt').textContent=rk.on?(rk.land||rk.t>FLY?'もうすぐ ちゃくち':'ひこう中'):rk.f>=1?'まんタン':'はしって ためよう'}$('dot').style.transform=`translate(${inp.x*25}px,${-inp.y*25}px)`}
  if(roll&&ac){const jet=run.rk?.on,on=(ground||jet)&&state==='play'&&!save.mute;roll.gain.setTargetAtTime(on?(jet?.85:clamp(v*.05,0,.6)):0,ac.currentTime,.06);roll.f.frequency.setTargetAtTime(jet?1500:150+v*50,ac.currentTime,.08)}
  gl.render(scene,cam)}
let last=0,acc=0;
function tick(dt){readInput();
  if(state==='ready'){ready-=dt;inp.x=inp.y=0;if(ready<=0){zero=raw&&{...raw};state='play';say('スタート！',.7)}}
  if(state==='play'||state==='won'){acc+=dt;while(acc>=1/120){step(1/120);acc-=1/120}}
  if(state==='won'&&winT>0){winT-=dt;if(winT<=0)winSheet()}}
function loop(n){requestAnimationFrame(loop);const dt=Math.min((n-last)/1000,.05);last=n;watchAudio(performance.now());if(window.__stop)return;tick(dt);draw(dt)}
setSkin(save.skin);menu();requestAnimationFrame(loop);
window.__g={get ac(){return ac},get stale(){return stale},step,draw,tick,inp,save,begin,menu,get L(){return L},get S(){return S},get T(){return T},get P(){return P},get V(){return Vv},get run(){return run},get state(){return state},set state(v){state=v},spawn,at,moff,snap,set yaw(v){yaw=v}};
}
