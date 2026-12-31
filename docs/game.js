{
const $=i=>document.getElementById(i), V3=THREE.Vector3, clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const R=.5, G=22, STEP=.5;
// ---------- セーブ ----------
let save={coins:0,skin:0,own:[0],stars:{},sens:19,mute:false,stage:0,help:'ask',speed:1};
try{Object.assign(save,JSON.parse(localStorage.getItem('korokoro')||'{}'))}catch(e){}
const store=()=>{try{localStorage.setItem('korokoro',JSON.stringify(save))}catch(e){}};
// 全コースが新しくなったので星は集め直し。遊べる範囲、コイン、ボールは引き継ぐ
if(save.ver!==2){const k=Object.keys(save.stars).filter(i=>save.stars[i]>0).map(Number);save.reach=k.length?Math.max(...k)+1:0;save.oldStars=save.stars;save.stars={};save.stage=10;save.ver=2;store()}
// 難易度を1段ずつ繰り上げ: 前の「ふつう」「むずかしい」→「やさしい」「ふつう」、前の「やさしい」→「れんしゅう」。星も一緒に移す
if(save.ver===2){const mv=i=>i<10?i+30:i-10,o={};for(const i in save.stars)o[mv(+i)]=save.stars[i];save.stars=o;save.stage=mv(save.stage|0);save.ver=3;store()}
save.stage=clamp(save.stage|0,0,LEVELS.length-1);
const PAGE=10,WORLD=['やさしい','ふつう','むずかしい','れんしゅう'];
const SPEED=[['ゆっくり',1],['ふつう',1.3],['はやい',1.65],['超はやい',2]],spd=()=>(SPEED[save.speed]||SPEED[1])[1]; // 時間の進み方を変えるので、ジャンプの届く距離は変わらない
const unlocked=i=>i>=30||i%PAGE===0||i<=save.reach||save.stars[i-1]>0;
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
const FORK=2.9,nrm=a=>a-Math.round(a/(2*Math.PI))*2*Math.PI; // 分かれ道で左右の道が中央からずれる幅
// 道(st)は p の i0..i1 を占める。out/in は {st, d}: つながる先の道と、広い床の中央から見た横のずれ
function buildPath(def){
  const p=[],objs=[],sts=[],by={};let x=0,y=0,z=0,h=0,k=0,st=null;
  const put=(q)=>{p.push({x,y,z,h,bk:0,u:0,st,...q});k=p.length};
  const obj=o=>objs.push({st,...o});
  const run1=(g)=>{
    if(g.loop){ // 1回転。出口は入口の横にずれる
      const n=Math.round(2*Math.PI*g.loop/STEP),X=x,Y=y,Z=z,sh=(g.w||4)+.7,sn=Math.sin(h),cs=Math.cos(h),s0=k*STEP;g.n=n;
      const q={w:g.w||4,gap:0,rail:0,mov:null,tramp:0,crumb:0,wind:0,loop:g,seg:g};
      const pos=e=>{const t=2*Math.PI*e,f=g.loop*Math.sin(t),l=sh*e*e*(3-2*e);x=X+sn*f+cs*l;y=Y+g.loop*(1-Math.cos(t));z=Z-cs*f+sn*l};
      for(let i=0;i<n;i++){pos(i/n);put(q)}pos(1);y=Y;
      for(let i=1;i<=6;i++)obj({k:'c',s:s0+n*STEP*i/7,d:0,lp:1});return}
    const len=g.pts?g.pts.len:g.deg?Math.abs(g.deg)*Math.PI/180*g.r:g.len, n=Math.max(2,Math.round(len/STEP)), sl=len/n, y0=y, h0=h, s0=k*STEP;
    const q={w:g.cyl?g.cyl*1.64:g.w||5,gap:g.gap||0,rail:g.rail||0,mov:g.mov||null,tramp:g.tramp||0,crumb:g.crumb||0,wind:g.wind||0,conv:g.conv||0,cyl:g.cyl||0,seg:g};
    for(let i=0;i<n;i++){
      const u0=i*sl,u1=len-u0,ev=x=>x>=4?1:(x=x/4,x*x*(3-2*x)),env=Math.min(ev(u0),ev(u1));
      put({...q,bk:g.bank?-Math.sign(g.deg)*g.bank*env:0,u:(g.u||0)*env});
      const e=(i+1)/n, hm=h0+(g.deg||0)*Math.PI/180*((i+.5)/n);
      if(g.pts){const w=g.pts.at(e);x=w.x;z=w.z;h=h+nrm(w.h-h)}
      else{x+=Math.sin(hm)*sl;z-=Math.cos(hm)*sl;h=h0+(g.deg||0)*Math.PI/180*e}
      y=y0+(g.dy||0)*(g.lin?e:g.kick?e*e:e*e*(3-2*e))+(g.wave?g.wave[0]*(1-Math.cos(2*Math.PI*g.wave[1]*e))/2:0);
    }
    if(g.wind)for(let v=2;v<len;v+=9)obj({k:'fan',s:s0+v*n*STEP/len,d:-Math.sign(g.wind)*((g.w||5)/2+2.4),dir:Math.sign(g.wind)});
    for(const o of g.o||[]){
      const f=n*STEP/len, a={k:o[0],s:s0+o[1]*f,d:o[2]};
      if(o[0]==='c'){for(let i=0;i<o[3];i++)obj({k:'c',s:s0+(o[1]+i*o[4])*f,d:o[2]});continue}
      if(o[0]==='push'||o[0]==='pend')Object.assign(a,{amp:o[3],sp:o[4],ph:o[5]});
      if(o[0]==='ring')a.y=o[3];
      if(o[0]==='launch')a.v=o[3];
      if(o[0]==='spin')Object.assign(a,{len:o[3],sp:o[4]});
      if(o[0]==='piston'||o[0]==='stomp')Object.assign(a,{side:o[2],d:0,per:o[3],ph:o[4]||0});
      if(o[0]==='tornado')Object.assign(a,{to:o[3],amp:o[4]||0,sp:o[5]||1,ph:o[6]||0});
      obj(a);
    }
  };
  // 今の位置から目標の位置・向きへ、なめらかな曲線でつなぐ
  const connect=(T,w,kk=.42)=>{const D=Math.hypot(T.x-x,T.z-z)*kk,A={x,z},B={x:x+Math.sin(h)*D,z:z-Math.cos(h)*D},C={x:T.x-Math.sin(T.h)*D,z:T.z+Math.cos(T.h)*D};
    const f=(t,c)=>{const m=1-t;return m*m*m*A[c]+3*m*m*t*B[c]+3*m*t*t*C[c]+t*t*t*T[c]},g=(t,c)=>{const m=1-t;return 3*m*m*(B[c]-A[c])+6*m*t*(C[c]-B[c])+3*t*t*(T[c]-C[c])};
    const cum=[0];for(let i=1;i<=400;i++)cum.push(cum[i-1]+Math.hypot(f(i/400,'x')-f((i-1)/400,'x'),f(i/400,'z')-f((i-1)/400,'z')));
    const len=cum[400],at=e=>{const v=e*len;let i=1;while(i<400&&cum[i]<v)i++;const t=(i-1+(v-cum[i-1])/(cum[i]-cum[i-1]||1))/400;return{x:f(t,'x'),z:f(t,'z'),h:Math.atan2(g(t,'x'),-g(t,'z'))}};
    run1({w,dy:T.y-y,pts:{len,at}})};
  const pose=()=>({x,y,z,h}),side=(P,d)=>({x:P.x+Math.cos(P.h)*d,y:P.y,z:P.z+Math.sin(P.h)*d,h:P.h});
  const S0=def.strands||{main:{track:def.track}},names=Object.keys(S0);
  for(const n of names){by[n]={n,def:S0[n],out:[],in:[]}}
  by[names[0]].pose=pose();
  for(const n of names){
    st=by[n];sts.push(st);const D=st.def;({x,y,z,h}=st.pose);st.i0=p.length;k=p.length;
    for(const g of D.track)run1(g);
    const outs=D.out||[];
    if(outs.length===1){const T=by[outs[0]],d=(D.in||0)*FORK;if(!T.pose)T.pose=side(pose(),-d);else connect(side(T.pose,d),D.w||4.6,D.k);st.out.push({st:T,d:0});T.in.push({st,d})}
    outs.length>1&&outs.forEach((m,i)=>{const d=(i?1:-1)*FORK;by[m].pose=side(pose(),d);st.out.push({st:by[m],d});by[m].in.push({st,d:0,o:d})});
    st.i1=p.length;st.s0=st.i0*STEP;st.s1=st.i1*STEP;
    if(outs.length)put({w:p.at(-1).w,gap:1,rail:0,mov:null,end:1,seg:{}});
    else put({w:6,gap:0,rail:0,mov:null,seg:D.track.at(-1)});
  }
  // 各道からゴールまでの残りの距離（最短）と、必ず通る道かどうか
  const last=sts.at(-1);for(const t of sts)t.rem=1e9;last.rem=-5;
  for(let i=0;i<sts.length;i++)for(const t of sts)for(const o of t.out)t.rem=Math.min(t.rem,o.st.rem+o.st.s1-o.st.s0);
  for(const t of sts){const seen=new Set([t]),q=[sts[0]];while(q.length){const a=q.pop();if(seen.has(a))continue;seen.add(a);a.out.forEach(o=>q.push(o.st))}t.must=t===sts[0]||t===last||!seen.has(last);t.back=t.out.length===1&&sts.indexOf(t.out[0].st)<sts.indexOf(t)}
  const goal=(p.length-1)*STEP-5;
  // ロケットを、平らで何もない場所に点在させる
  const flat=s=>{for(let i=Math.round((s-3)/STEP);i<=(s+3)/STEP;i++){const a=p[i];if(!a||a.end||a.loop||a.wind||a.conv||a.cyl||a.w>9||a.w<3.2||a.st!==p[Math.round(s/STEP)]?.st||a.gap||a.tramp||a.mov||a.crumb||a.u||a.seg.lin||a.seg.kick||Math.abs(p[i+1].y-a.y)>STEP*.4)return false}
    for(let i=Math.round((s-16)/STEP);i<s/STEP;i++)if(p[i]?.gap||p[i]?.loop)return false; // ジャンプの着地で飛び越えない位置に置く
    return !objs.some(o=>Math.abs(o.s-s)<(o.k==='c'?1.2:o.k==='rocket'?60:3.5))};
  const n=def.rk||0;
  for(let i=0;i<n;i++){const c=goal*(i+.22)/n;for(let j=0;j<120;j++){const s=c+(j%2?-1:1)*Math.ceil(j/2)*STEP;if(s<13||!p[Math.round(s/STEP)]||(p[Math.round(s/STEP)].st.rem+p[Math.round(s/STEP)].st.s1-s)<75||!flat(s))continue;
    const w=p[Math.round(s/STEP)].w;objs.push({k:'rocket',s,st:p[Math.round(s/STEP)].st,d:(i%2?-1:1)*Math.max(0,w/2-1.9)});break}}
  // 真上に別の道が重なる場所（らせん）では低く飛ぶため、頭上の高さを調べておく
  p.forEach((a,i)=>{a.roof=1e9;for(let j=0;j<p.length;j+=2){const b=p[j];if(Math.abs(i-j)>16&&!b.loop&&b.y>a.y+3&&b.y<a.roof&&Math.hypot(a.x-b.x,a.z-b.z)<b.w/2+4)a.roof=b.y}});
  return {p,objs,goal,sts};
}
const at=(s)=>{const p=L.p,f=clamp(s/STEP,0,p.length-1.001);let i=f|0,e=f-i;if(p[i].end){i--;e=1}const a=p[i],b=p[i+1];
  return {i,x:a.x+(b.x-a.x)*e,y:a.y+(b.y-a.y)*e,z:a.z+(b.z-a.z)*e,h:a.h+(b.h-a.h)*e,slope:(b.y-a.y)/STEP,bk:a.bk+(b.bk-a.bk)*e,u:a.u+(b.u-a.u)*e,cyl:a.cyl||0,a}};
const stOf=s=>L.p[clamp(Math.floor(s/STEP+1e-6),0,L.p.length-1)].st, rem=s=>{const t=stOf(s);return t.rem+t.s1-s};
let Dn=0; // ボールの横位置（分かれ道の先読みに使う）
const near1=(l,key='d')=>l.reduce((a,b)=>Math.abs((b[key]??b.d)-Dn)<Math.abs((a[key]??a.d)-Dn)?b:a);
const fwd=(s,x)=>{let t=stOf(s);s+=x;for(let i=0;i<4;i++){if(s>t.s1&&t.out.length){const o=near1(t.out).st;s=o.s0+s-t.s1;t=o}else if(s<t.s0&&t.in.length){const o=near1(t.in).st;s=o.s1-(t.s0-s);t=o}else break}return clamp(s,t.s0,t.s1)};
const ah=x=>at(fwd(S,x));
// 分かれ道の手前で、おたすけや自動操縦がめざす横位置
const cen=()=>{const t=stOf(S);if(t.out.length>1&&S>t.s1-12)return near1(t.out).d;return 0};
const cylZ=(c,d)=>Math.sqrt(c*c-Math.min(Math.abs(d),c*.93)**2);
const rise=(q,d)=>q.bk*d+q.u*d*d+(q.cyl?cylZ(q.cyl,d)-q.cyl:0),grad=(q,d)=>q.bk+2*q.u*d-(q.cyl?clamp(d,-q.cyl*.93,q.cyl*.93)/cylZ(q.cyl,d):0); // 横位置dでの路面の高さ（傾き・チューブ）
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
function loopPose(s,d,up){const q=at(s),g=q.a.loop,sg=q.a.st,f=(s/STEP-loop0(q.i))/g.n,t=2*Math.PI*f,sn=Math.sin(q.h),cs=Math.cos(q.h),n=[-sn*Math.sin(t),Math.cos(t),cs*Math.sin(t)];
  return {t,x:q.x+cs*d+n[0]*up,y:q.y+n[1]*up,z:q.z+sn*d+n[2]*up,n,h:q.h,tan:[sn*Math.cos(t),Math.sin(t),-cs*Math.cos(t)]}}
const loop0=i=>{const g=L.p[i].loop;while(i>0&&L.p[i-1].loop===g)i--;return i};
function loopMesh(def,i0,i1){ // 1回転する帯
  const P=[],C=[],N=[],col=def.col.map(c=>new THREE.Color(c)),w=L.p[i0].w,hw=w/2,E=.24,cells=3,cw=(w-2*E)/cells,n=i1-i0;
  const quad=(a,b,c,d,k,nn)=>{for(const e of[a,b,c,a,c,d]){P.push(...e);C.push(k.r,k.g,k.b);N.push(...nn)}};
  const pt=(i,d,up)=>{const q=loopPose(Math.min(i,i1-.001)*STEP,d,up);return [q.x,q.y,q.z]};
  for(let i=i0;i<i1;i++){const m=loopPose((i+.5)*STEP,0,0),nn=m.n,dn=nn.map(v=>-v),rt=[Math.cos(m.h),0,Math.sin(m.h)];
    for(let j=0;j<cells;j++){const a=-hw+E+j*cw,b=a+cw;quad(pt(i,a,0),pt(i,b,0),pt(i+1,b,0),pt(i+1,a,0),col[((i/3|0)+j)%2],nn)}
    for(const g of[-1,1]){const o=g*hw,q=g*(hw-E),l=Math.min(o,q),h=Math.max(o,q),sd=rt.map(v=>v*g);quad(pt(i,l,.3),pt(i,h,.3),pt(i+1,h,.3),pt(i+1,l,.3),col[2],nn);
      const a=pt(i,o,-.4),b=pt(i,o,.3),c=pt(i+1,o,.3),d=pt(i+1,o,-.4);g<0?quad(a,b,c,d,col[3],sd):quad(d,c,b,a,col[3],sd);const e=pt(i,q,0),f=pt(i,q,.3),k=pt(i+1,q,.3),m2=pt(i+1,q,0),is=rt.map(v=>-v*g);g>0?quad(e,f,k,m2,col[2],is):quad(m2,k,f,e,col[2],is)}
    quad(pt(i,hw,-.4),pt(i,-hw,-.4),pt(i+1,-hw,-.4),pt(i+1,hw,-.4),col[3],dn)}
  const g=new THREE.BufferGeometry();for(const [k,a] of[['position',P],['color',C],['normal',N]])g.setAttribute(k,new THREE.Float32BufferAttribute(a,3));
  return mesh(g,new THREE.MeshLambertMaterial({vertexColors:true,side:2,emissive:'#33261c'}),1)}
const canv=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t};
const geo=(P,U,I,N)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));g.setIndex(I);if(N)g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));else g.computeVertexNormals();return g};
function pipeMesh(def,i0,i1){ // 円筒の道。真ん中を外れると横へ落ちやすい
  const c=L.p[i0].cyl,P=[],U=[],N=[],I=[],K=28;
  for(let i=i0;i<=i1;i++){const q=L.p[i],cs=Math.cos(q.h),sn=Math.sin(q.h);for(let j=0;j<=K;j++){const a=j/K*2*Math.PI,x=Math.sin(a)*c,y=Math.cos(a);P.push(q.x+cs*x,q.y+y*c-c,q.z+sn*x);N.push(cs*Math.sin(a),y,sn*Math.sin(a));U.push(j/K*6,(i-i0)*STEP/4)}
    if(i<i1)for(let j=0;j<K;j++){const a=(i-i0)*(K+1)+j,b=a+K+1;I.push(a,a+1,b+1,a,b+1,b)}}
  const T0=canv(128,128,x=>{x.fillStyle=def.col[0];x.fillRect(0,0,128,128);x.fillStyle=def.col[1];x.fillRect(0,0,64,128);x.fillStyle=def.col[2];x.fillRect(0,0,128,12);x.fillRect(0,0,7,128)}),G0=new THREE.Group();
  G0.add(mesh(geo(P,U,I,N),new THREE.MeshLambertMaterial({map:T0,side:2})));for(const i of[i0,i1]){const q=L.p[i],e=mesh(new THREE.CircleGeometry(c*.995,30),new THREE.MeshLambertMaterial({color:def.col[3],side:2}));e.position.set(q.x,q.y-c,q.z);e.rotation.y=-q.h;G0.add(e)}
  const v=L.p[i0].conv;if(v)L.belts.push({t:T0,v:-v[0]*6/(2*Math.PI*c)});return G0}
function beltMesh(i0,i1){ // コンベア: 矢印の向きへ運ばれる
  const p=L.p,[cx,cy]=p[i0].conv,P=[],U=[],I=[],lat=Math.abs(cx)>=Math.abs(cy),sg=Math.sign(lat?cx:cy),hw=p[i0].w/2-.24;
  for(let i=i0;i<=i1;i++){const q=p[i];for(const g of[-1,1]){const d=g*hw;P.push(q.x+Math.cos(q.h)*d,q.y+rise(q,d)+.035,q.z+Math.sin(q.h)*d);const v=(i-i0)*STEP;U.push((lat?d:v)*sg/1.7,(lat?v:d)/1.7)}if(i<i1){const a=(i-i0)*2;I.push(a,a+1,a+3,a,a+3,a+2)}}
  const T0=canv(128,128,x=>{x.fillStyle='#33475b';x.fillRect(0,0,128,128);x.fillStyle='#24364a';x.fillRect(0,0,10,128);x.fillStyle='#ffd23f';x.beginPath();x.moveTo(34,18);x.lineTo(66,18);x.lineTo(104,64);x.lineTo(66,110);x.lineTo(34,110);x.lineTo(72,64);x.fill()});
  L.belts.push({t:T0,v:-Math.abs(lat?cx:cy)/1.7});const N=[];for(let i=0;i<P.length;i+=3)N.push(0,1,0);return mesh(geo(P,U,I,N),new THREE.MeshLambertMaterial({map:T0,side:2}),0)}
const hazard=()=>canv(64,64,x=>{x.fillStyle='#ffd23f';x.fillRect(0,0,64,64);x.fillStyle='#22303f';for(let i=-64;i<128;i+=32){x.beginPath();x.moveTo(i,64);x.lineTo(i+16,64);x.lineTo(i+80,0);x.lineTo(i+64,0);x.fill()}});
// 機械の動き: 待つ → 予告でふるえる → 一気に出る → 止まる → 戻る
const cyc=(o,T)=>((T/o.per+o.ph)%1+1)%1,extAt=(o,T)=>{const u=cyc(o,T);return u<.55?0:u<.67?.035*Math.abs(Math.sin(u*400)):u<.74?((u-.67)/.07)**1.6:u<.84?1:1-(u-.84)/.16};
const faceOf=(o,hw,T)=>o.side*(hw+.45-extAt(o,T)*(2*hw-.15));
function funnel(o,def){ // 竜巻: うずの輪を重ねて、揺らしながら回す
  const g=new THREE.Group(),bad=o.to<0,c=bad?'#6b4a7d':'#ffffff',m=new THREE.MeshLambertMaterial({color:c,transparent:true,opacity:bad?.62:.68,depthWrite:false,emissive:c,emissiveIntensity:.35});o.r=[];
  for(let i=0;i<11;i++){const R0=.55+i*i*.026+i*.1,t=new THREE.Mesh(new THREE.TorusGeometry(R0,.13+i*.022,8,30,5.3).rotateX(Math.PI/2),m);t.position.y=.25+i*.72;g.add(t);o.r.push(t)}
  const cone=new THREE.Mesh(new THREE.CylinderGeometry(3.6,.4,8,26,1,true),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.2,side:2,depthWrite:false}));cone.position.y=4;g.add(cone);
  const base=new THREE.Mesh(new THREE.RingGeometry(1.1,1.5,30).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:bad?'#ff4f38':'#ffd23f'}));base.position.y=.05;g.add(base);return g}
function signBoard(txt,color){const c=document.createElement('canvas');c.width=512;c.height=192;const x=c.getContext('2d');const paintIt=(t,col)=>{x.fillStyle='#fff';x.fillRect(0,0,512,192);x.fillStyle=col;x.fillRect(12,12,488,168);x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';let f=92;do{x.font=`${f}px "Mochiy Pop One","Hiragino Maru Gothic ProN",sans-serif`;f-=6}while(x.measureText(t).width>450&&f>30);x.fillText(t,256,100)};paintIt(txt,color);
  const T=new THREE.CanvasTexture(c);T.colorSpace=THREE.SRGBColorSpace;return {T,paint:(a,b)=>{paintIt(a,b);T.needsUpdate=true}}}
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
  const def=LEVELS[n];L={n,def,...buildPath(def),root:new THREE.Group(),crumbs:new Map(),tramps:new Map(),belts:[]};scene.add(L.root);
  const [a,b,c]=def.sky;document.body.style.background=`linear-gradient(${a},${b} 42%,${c} 72%)`;
  scene.fog=new THREE.Fog(c,38,150);
  const add=(o)=>(L.root.add(o),o),p=L.p,hot=mat('#ff4f38'),steel=mat('#f4f8fb'),ink=mat('#2b4a68');
  for(let i=0;i<p.length-1;){let j=i;while(j<p.length-1&&p[j].seg===p[i].seg)j++;
    if(!p[i].gap){const m=add(p[i].tramp?trampoline(def,i,j):p[i].loop?loopMesh(def,i,j):p[i].cyl?pipeMesh(def,i,j):ribbon(def,i,j));if(p[i].conv&&!p[i].cyl)add(beltMesh(i,j));if(p[i].crumb)L.crumbs.set(p[i].seg,{m,t:-1});if(p[i].mov){(L.movers||=[]).push({m,mov:p[i].mov,h:p[i].h})}}i=j}
  const pil=mat(def.col[3]);
  for(let i=8;i<p.length-4;i+=22)if(!p[i].gap&&!p[i].mov&&!p[i].crumb&&!p[i].tramp&&!p[i].loop){const q=p[i];if(p.some((o,j)=>Math.abs(j-i)>16&&o.y<q.y&&Math.hypot(o.x-q.x,o.z-q.z)<o.w/2+1.2))continue;const m=add(mesh(new THREE.CylinderGeometry(.35,.7,60,10),pil,0));m.position.set(q.x,q.y-30-TH,q.z)}
  // 分かれ道の仕切りと看板
  const SG={easy:['やさしい','#2f9e5b'],hard:['むずかしい','#ff4f38'],long:['とおまわり','#1f7fd6'],short:['ちかみち','#ff8a1f'],q:['？','#7a4fa0']};
  for(const t of L.sts){if(t.out.length>1)L.objs.push({k:'post',s:t.s1-.7,d:0,rad:.8,st:t,wedge:1});
    if(t.def.sign){const o={k:'sign',s:t.s0+1.6,d:0,st:t,b:signBoard(...SG[t.def.sign])};t.sign=o;L.objs.push(o)}}
  for(const o of L.objs){
    const g=new THREE.Group();o.g=g;
    if(o.k==='c'){const m=mesh(coinG,coinM);g.add(m);if(o.lp){const q=loopPose(o.s,o.d,.8);g.position.set(q.x,q.y,q.z);g.rotation.y=-q.h}else place(g,o.s,o.d,.75)}
    else if(o.wedge){const a=mesh(new THREE.CylinderGeometry(.8,.95,1.3,24),mat('#ffd23f')),b=mesh(new THREE.CylinderGeometry(.82,.82,.3,24),ink);a.position.y=.65;b.position.y=.8;const t=mesh(new THREE.SphereGeometry(.45,18,12),hot);t.position.y=1.6;g.add(a,b,t);place(g,o.s,0)}
    else if(o.k==='sign'){const W=o.st&&at(o.s).a.w/2-.1;for(const s of[-1,1]){const c=mesh(new THREE.CylinderGeometry(.11,.11,3.9,8),steel);c.position.set(s*W,1.95,0);g.add(c)}const m=mesh(new THREE.BoxGeometry(W*2+.2,1.55,.14),new THREE.MeshBasicMaterial({map:o.b.T}),1);m.position.y=3.5;g.add(m);place(g,o.s,0)}
    else if(o.k==='fan'){const q=at(o.s),pole=mesh(new THREE.CylinderGeometry(.12,.16,5,8),steel);pole.position.y=-.9;const hd=new THREE.Group(),hub=mesh(new THREE.SphereGeometry(.3,14,10),hot);hd.position.set(o.dir*.4,1.7,0);hd.add(hub);for(let i=0;i<4;i++){const b=mesh(new THREE.BoxGeometry(.08,1.5,.5).translate(0,.85,0),mat('#ffffff'));b.rotation.x=i*Math.PI/2;hd.add(b)}const rg=mesh(new THREE.TorusGeometry(1.75,.1,8,30).rotateY(Math.PI/2),ink);rg.position.copy(hd.position);g.add(pole,hd,rg);o.hd=hd;place(g,o.s,o.d)}
    else if(o.k==='piston'){const hw=at(o.s).a.w/2,sd=o.side;o.hw=hw;const hz=new THREE.MeshLambertMaterial({map:hazard()}),box=mesh(new THREE.BoxGeometry(2,2,2.8),ink);box.position.set(sd*(hw+2.6),.6,0);const hd=new THREE.Group(),pl=mesh(new THREE.BoxGeometry(.5,1.7,2.3),hz),rod=mesh(new THREE.CylinderGeometry(.32,.32,2*hw+2,16).rotateZ(Math.PI/2),steel);pl.position.set(sd*.25,.95,0);rod.position.set(sd*(hw+1.4),.95,0);hd.add(pl,rod);
      const lamp=mesh(new THREE.SphereGeometry(.3,14,10),new THREE.MeshBasicMaterial({color:'#ffd23f'}),0);lamp.position.set(sd*(hw+2.6),1.9,0);const leg=mesh(new THREE.BoxGeometry(.8,3,1.2),ink,0);leg.position.set(sd*(hw+2.6),-1.8,0);g.add(box,hd,lamp,leg);o.hd=hd;o.lamp=lamp;place(g,o.s,0)}
    else if(o.k==='stomp'){const hw=at(o.s).a.w/2;o.hw=hw;for(const e of[-1,1]){const c=mesh(new THREE.BoxGeometry(.4,6.6,.6),ink);c.position.set(e*(hw+.45),2.6,0);g.add(c)}const top=mesh(new THREE.BoxGeometry(hw*2+1.7,.7,1.5),ink);top.position.y=6;const hd=new THREE.Group(),pl=mesh(new THREE.BoxGeometry(hw*1.84,.9,2.2),new THREE.MeshLambertMaterial({map:hazard()})),rod=mesh(new THREE.CylinderGeometry(.4,.4,4.2,16),steel);pl.position.y=.45;rod.position.y=2.9;hd.add(pl,rod);
      const lamp=mesh(new THREE.SphereGeometry(.3,14,10),new THREE.MeshBasicMaterial({color:'#ffd23f'}),0);lamp.position.y=6.6;g.add(top,hd,lamp);o.hd=hd;o.lamp=lamp;place(g,o.s,0)}
    else if(o.k==='tornado'){g.add(funnel(o,def));place(g,o.s,o.d)}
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
  L.rem0=rem(0);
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
const sfx={coin(){beep(990,990,.07,'square',.06);beep(1320,1320,.16,'square',.06,.07)},bump(v){beep(170,60,.14,'triangle',clamp(v*.05,.08,.4))},fall(){beep(520,90,.6,'sine',.2)},pick(){[523,784,1047,1319].forEach((f,i)=>beep(f,f,.1,'square',.07,i*.07))},ring(){[880,1175,1568].forEach((f,i)=>beep(f,f,.12,'triangle',.18,i*.05))},launch(){beep(140,1100,.55,'sawtooth',.1);beep(90,500,.5,'sine',.3)},lift(){beep(300,760,.5,'sine',.16);beep(450,1140,.5,'sine',.08,.08)},press(){beep(110,35,.22,'square',.22)},land(){beep(130,40,.3,'triangle',.45)},tramp(){beep(180,720,.28,'sine',.3)},crack(){beep(240,120,.1,'square',.07)},boost(){beep(260,900,.3,'sawtooth',.07)},check(){beep(660,660,.1,'triangle',.2);beep(880,880,.2,'triangle',.2,.1)},goal(){[523,659,784,1047].forEach((f,i)=>beep(f,f,.25,'triangle',.22,i*.12))}};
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
const ahead=()=>{if(run){run.dir=run.cy=1;run.bt=run.bd=0;run.lat=0}};
let face=0; // 0=前向き, π=後ろ向き
const fx=()=>Math.cos(face)<0?-1:1;
function facing(vs,dt){ // 後ろへ転がり続けたら、視点をボールの進む向きへ回す
  const r=run,v=-vs*r.dir,k=spd(); // v: いまの視点と逆向きの速さ
  if(v>1.5){r.bt+=dt/k;r.bd=(r.bd||0)+v*dt}else if(v<.3)r.bt=r.bd=0; // 前へ転がり直したら数え直し
  r.idle=r.dir<0&&Math.abs(vs)<1?(r.idle||0)+dt/k:0;if(r.idle>.8){r.idle=0;ahead();return} // 後ろ向きで止まったら、ゴールの方へ向き直る
  const push=inp.y*r.cy*r.dir; // プラスなら、視点の奥へ進もうとしている
  // 後ろを向くのは、自分で戻る操作をして1秒以上・8m以上戻ったときだけ（押し戻された、少し下がっただけでは変えない）
  const turn=r.dir>0?push<-.2&&r.bt>1&&r.bd>8||push<.25&&r.bd>20:r.bt>.35&&r.bd>1.5;
  if(turn){r.dir*=-1;r.bt=r.bd=0;r.lat=Math.sign(inp.y);if(r.dir<0&&state==='play')say('ゴールは うしろだよ',1.3)}
  if(r.dir!==r.cy&&(Math.abs(inp.y)<.25||Math.sign(inp.y)!==r.lat))r.cy=r.dir} // 傾けたままなら、同じ向きへ進み続ける
function spawn(s){ahead();const q=at(s);S=s;P.set(q.x,q.y+R+.6,q.z);Vv.set(0,0,0);ground=false;freeze=.35}
const near=(S,t)=>{let best=1e9,bs=S;const c=Math.round(S/STEP),c0=Math.floor(S/STEP+1e-6),p=L.p;for(let i=Math.max(t.i0,c-7);i<Math.min(t.i1,c+8);i++){const a=p[i],b=p[i+1],dx=b.x-a.x,dz=b.z-a.z,l=dx*dx+dz*dz;if(l<1e-6||(a.loop&&(i<c0||a.loop!==p[c0].loop&&i>c0+1)))continue; // 通り過ぎたループには戻らない
    const e=clamp(((P.x-a.x)*dx+(P.z-a.z)*dz)/l,0,1),D=(P.x-a.x-dx*e)**2+(P.z-a.z-dz*e)**2;if(D<best)best=D,bs=(i+e)*STEP}return bs};
function locate(){ // いまの道での位置。道の端を越えたら、つながる道へ乗り換える
  let t=stOf(S),s=near(S,t);
  for(let n=0;n<2;n++){const q=at(s),al=(P.x-q.x)*Math.sin(q.h)-(P.z-q.z)*Math.cos(q.h);Dn=(P.x-q.x)*Math.cos(q.h)+(P.z-q.z)*Math.sin(q.h);
    if(s>=t.s1-1e-4&&t.out.length&&al>1e-4){const o=t.out.length>1?near1(t.out).st:t.out[0].st;cross(t,o);t=o;s=near(t.s0,t)}
    else if(s<=t.s0+1e-4&&t.in.length&&al<-1e-4){t=near1(t.in).st;s=near(t.s1,t)}else break}
  return s}
function cross(a,b){ // 道の乗り換え。前半へ戻る道だったら知らせ、看板にも残す
  if(state!=='play')return;
  if(a.back&&!run.res){say('もとの みちに もどったよ',1.8,'こんどは ちがう ほうへ いってみよう');if(a.sign&&!a.known){a.known=1;a.sign.b.paint('もどる みち','#6b7a88')}for(const o of a.in)for(const x of o.st.out)if(x.st!==a&&x.st.sign&&!x.st.known){x.st.known=1;x.st.sign.b.paint('すすむ みち','#2f9e5b')}}}
// ---------- ループ（1回転） ----------
function enterLoop(vs,d){ahead();const g=at(S).a.loop,w=at(S).a.w,i=loop0(at(S).i);run.loop={g,s:Math.max(S,i*STEP),e:(i+g.n)*STEP,v:Math.max(vs,17),d:clamp(d,-w/2+.7,w/2-.7),w,t:0,s0:i*STEP};run.hop=run.fly=0;if(state==='play')say('ループ！',1);sfx.launch();buzz(30)}
function loopStep(dt){const l=run.loop;l.t+=dt;const f=(l.s-l.s0)/(l.e-l.s0);l.v=clamp(l.v-G*.5*Math.sin(2*Math.PI*f)*dt,12,23);l.d=clamp(l.d+(inp.x*5-(run.assist?l.d*2:0))*dt,-l.w/2+.7,l.w/2-.7);l.s+=l.v*dt;run.time+=dt/spd();ground=true;run.was=true;
  if(l.s>=l.e-.01){S=l.e;const q=at(S);P.set(q.x+Math.cos(q.h)*l.d,q.y+R,q.z+Math.sin(q.h)*l.d);const v=Math.max(l.v,12);Vv.set(Math.sin(q.h)*v,0,-Math.cos(q.h)*v);run.loop=null;run.out=l.e;return}
  S=l.s;const q=loopPose(S,l.d,R),k=Math.min(1,l.t*8);P.set(P.x+(q.x-P.x)*k,P.y+(q.y-P.y)*k,P.z+(q.z-P.z)*k);l.n=q.n;Vv.set(q.tan[0]*l.v,q.tan[1]*l.v,q.tan[2]*l.v);
  for(const o of L.objs)if(o.lp&&!o.dead&&!o.got&&Math.abs(o.s-S)<.7){o.got=.001;gain(o,1);sfx.coin()}}
const gain=(o,n)=>{run.coins+=n;if(o.st.must)run.must+=n};
// ---------- 竜巻 ----------
const tpos=o=>o.d+o.amp*Math.sin(T*o.sp+o.ph);
function whirl(o){ahead();let s=fwd(o.s,o.to),i=0;const ok=s=>{const a=at(s).a;return!a.gap&&!a.mov&&!a.tramp&&!a.crumb&&!a.loop&&!a.end};while(i++<60&&!ok(s))s=fwd(s,o.to<0?-STEP:STEP);
  const q=at(s);run.tor={o,t:0,s1:s,x:q.x,y:q.y+R+.2,z:q.z,h:q.h,a:Math.atan2(P.z-o.g.position.z,P.x-o.g.position.x),y0:P.y,d:0};run.hop=run.fly=0;ground=false;sfx.launch();buzz([30,30,30,30,30]);if(state==='play')say(o.to<0?'うわーっ！':'たつまきジャンプ！',1.4)}
function torStep(dt){const r=run.tor,o=r.o,UP=1.25,X=o.g.position;r.t+=dt;run.time+=dt/spd();ground=false;run.was=false;const x=P.x,y=P.y,z=P.z;
  if(r.t<UP){const e=r.t/UP,R1=.9+e*1.7;r.a+=dt*(7+e*9);const k=Math.min(1,r.t*6);P.set(P.x+(X.x+Math.cos(r.a)*R1-P.x)*k,r.y0+e*e*7,P.z+(X.z+Math.sin(r.a)*R1-P.z)*k);r.f={x:P.x,y:P.y,z:P.z}}
  else{const D=Math.hypot(r.x-r.f.x,r.z-r.f.z),tt=.9+D*.028,e=Math.min(1,(r.t-UP)/tt),H=2.5+D*.11;r.d=clamp(r.d+inp.x*3*dt,-1.2,1.2);
    P.set(r.f.x+(r.x+Math.cos(r.h)*r.d-r.f.x)*e,r.f.y+(r.y-r.f.y)*e*e+4*H*e*(1-e),r.f.z+(r.z+Math.sin(r.h)*r.d-r.f.z)*e);
    if(e>=1){S=r.s1;run.tor=null;shake=1;sfx.land();buzz(50);const v=o.to<0?0:5;Vv.set(Math.sin(r.h)*v,0,-Math.cos(r.h)*v);run.calm=1.2;return}
    if(e>.5&&S!==r.s1){S=r.s1}}
  Vv.set((P.x-x)/dt,(P.y-y)/dt,(P.z-z)/dt)}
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
function charge(m){const r=run.rk;if(r.f<1)r.f=Math.min(1,r.f+m/CHARGE);if(r.f>=1&&rem(S)>34){ahead();r.on=1;r.t=0;r.land=0;r.H=0;run.hop=run.fly=0;ground=false;Vv.y=5;say('はっしゃ！',1);sfx.launch();buzz([40,30,60])}}
function landable(){ // これから降りる先に、穴や動く床、しかけがないか
  const far=run.rk.t<FLY?20:13; // 5秒を過ぎたら、短い足場にも素早く降りる
  for(let x=2;x<=far;x+=STEP){const a=ah(x).a;if(a.gap||a.tramp||a.mov||a.crumb||a.loop||a.cyl||a.conv||a.w<3)return false}
  return run.rk.t>FLY+1.5||!L.objs.some(o=>['push','spin','pend','post','piston','stomp'].includes(o.k)&&o.st===stOf(S)&&o.s>S+3&&o.s<S+far+2)}
function flyStep(dt){const r=run.rk,play=state==='play';r.t+=dt/spd();if(play)run.time+=dt/spd();ground=false;run.was=false;
  const h0=at(S).h;S=locate();if(at(S).a.loop){const i=loop0(at(S).i),g=at(S).a.loop;for(const o of L.objs)if(o.lp&&!o.got&&!o.dead&&o.s>=i*STEP&&o.s<(i+g.n)*STEP){o.got=.001;gain(o,1);sfx.coin()}S=(i+g.n)*STEP;S=locate()} // ループの中をくぐり抜ける
  const q=at(S),dh=nrm(q.h-h0),c=Math.cos(dh),e=Math.sin(dh),x0=Vv.x;Vv.x=x0*c-Vv.z*e;Vv.z=x0*e+Vv.z*c; // コースに沿って自動で曲がる
  const sn=Math.sin(q.h),cs=Math.cos(q.h),hw=q.a.w/2,close=rem(S)<24,mid=cen();let d=(P.x-q.x)*cs+(P.z-q.z)*sn,vs=Vv.x*sn-Vv.z*cs,vd=Vv.x*cs+Vv.z*sn;
  if(!r.land&&(close||(r.t>FLY-.8&&landable())))r.land=r.t<FLY?1:1.6;
  const want=S>L.goal+1?0:close?5:r.land?8/r.land:CRUISE+(play?inp.y*3.5:0);vs+=(want-vs)*(1-Math.exp(-dt*(S>L.goal?5:r.land?2.2*r.land:2.2)));
  const lim=r.land?Math.max(.3,hw-1.1):hw+2.5;vd+=(play?inp.x:0)*24*dt;if(Math.abs(d)>lim)vd-=(d-Math.sign(d)*lim)*(r.land?16:9)*dt;if(r.land||run.assist)vd-=(d-mid)*3*dt;vd*=Math.exp(-dt*2.6);
  const solid=!q.a.gap&&!q.a.mov&&!q.a.tramp&&!q.a.crumb,floor=q.y+rise(q,clamp(d,-hw,hw)),max=Math.min(7,Math.max(2.8,q.a.roof-q.y-8));
  if(r.land){r.H=Math.max(solid?0:2.5,Math.min(r.H,max)-(solid?6.5*r.land*dt:0))}else r.H+=(max-r.H)*(1-Math.exp(-dt*2.4));
  const base=r.land?floor:Math.max(floor,...[3,6].map(v=>ah(v)).filter(v=>!v.a.loop).map(v=>v.y)),vy=clamp(q.slope*vs+(base+R+r.H-P.y)*3.2,-16,14);Vv.y+=(vy-Vv.y)*(1-Math.exp(-dt*7));
  Vv.x=sn*vs+cs*vd;Vv.z=-cs*vs+sn*vd;P.addScaledVector(Vv,dt);if(solid&&Math.abs(d)<hw&&P.y<floor+R)P.y=floor+R;
  for(const o of L.objs){if(o.dead||o.got||o.st!==q.a.st||Math.abs(o.s-S)>3)continue; // 下にあるコイン・輪・旗も取れる
    if(o.k==='c'&&Math.abs(o.d-d)<7){o.got=.001;gain(o,1);sfx.coin()}
    else if(o.k==='ring'&&!o.on){o.on=.001;gain(o,3);sfx.ring()}
    else if(o.k==='check'&&!o.on&&S>o.s)passFlag(o)}
  if(r.land&&solid&&Math.abs(d)<hw-.1&&r.H<=0&&P.y<floor+R+.35){run.rk=null;Vv.y=Math.min(0,q.slope*vs);rkOut.t=0;rkOut.v.set(sn*10,9,-cs*10);sfx.bump(3);if(play)say('ちゃくち！',.9)}
  if(play&&S>=L.goal)won()}
function passFlag(o){o.on=1;delete fails[fkey()];run.check=o.s;o.flags.forEach(f=>f.material.color.set('#ff4f38'));sfx.check();say('チェックポイント',1)}
function step(dt){
  const rate=(run.assist?.45:1)/Math.sqrt(spd()),dT=dt*rate;
  T+=dT;for(const c of L.crumbs.values())if(c.t>=0&&!run.assist)c.t+=dt;for(const c of L.tramps.values())c.t+=dt;
  if(freeze>0){freeze-=dt;return}
  if(run.res){carry(dt);run.time+=dt/spd();return}
  if(run.tor){torStep(dt);return}
  if(run.loop){loopStep(dt);return}
  if(run.rk?.on){flyStep(dt);return}
  const h0=at(S).h;S=locate();let q=at(S);if(run.calm>0)run.calm-=dt;const sn=Math.sin(q.h),cs=Math.cos(q.h);
  { // カーブではボールの向きを少しだけコースに合わせる
    const dh=nrm(q.h-h0)*.55,c=Math.cos(dh),s=Math.sin(dh),x=Vv.x;if(ground){Vv.x=x*c-Vv.z*s;Vv.z=x*s+Vv.z*c}}
  let d=(P.x-q.x)*cs+(P.z-q.z)*sn, vs=Vv.x*sn-Vv.z*cs, vd=Vv.x*cs+Vv.z*sn;
  Dn=d;
  if(q.a.loop){enterLoop(vs,d);return}
  if(run.out&&Math.abs(S-run.out)<.02)vs=Math.max(vs,1.5); // ループの出口には後ろから入れない
  if(S<=.02&&vs<0)vs=0; // スタート地点より後ろへは行けない
  const ice=L.def.ice&&ground?.45:1,k=ground?1:run.hop?1.3:run.fly?.5:.35,ky=!ground&&run.fly?.15:k,ix=state==='won'?0:inp.x*fx(),iy=state==='won'?0:inp.y*run.cy,cv=q.a.conv?q.a.conv.map(v=>v*(run.assist?.3:1)):[0,0];if(ground)facing(vs,dt);
  vs+=(iy*13*ky-(ground?G*.55*q.slope:0))*dt;vd+=(ix*14*k-(ground?G*.55*grad(q,d)*(run.assist&&q.cyl?.35:1):0))*dt;
  if(ground&&q.a.conv){vs=cv[1]+(vs-cv[1])*Math.exp(-dt*1.3);vd=cv[0]+(vd-cv[0])*Math.exp(-dt*3)}
  else if(ground){vs*=Math.exp(-dt*(1.05+(Math.abs(iy)<.05?.7:0)+(state==='won'?2.5:0))*ice);vd*=Math.exp(-dt*(1.9+(Math.abs(ix)<.05?1:0))*ice)}
  else if(run.hop){vs*=Math.exp(-dt*.8);vd*=Math.exp(-dt*1.1)}
  if(q.a.wind)vd+=q.a.wind*(.62+.38*Math.sin(T*1.5))*(run.assist?.3:1)*(ground?1:.55)*dt; // 横風
  const a=q.a,off=a.mov?moff(a.mov):0,hw=a.w/2;
  if(ground&&a.mov){const o=a.mov[0]*Math.sin((T-dT)*a.mov[1]);d+=off-o}
  if(run.assist){ // 真ん中へやさしく寄せ、ふちでは見えない壁で止める
    vd+=((a.w>9?cen():off)-d)*(ground?5:2.2)*(1-.6*Math.abs(ix))*dt;const lim=Math.max(.1,hw-R*.8),x=d-off;
    if(!a.gap&&P.y>q.y+rise(q,d)-.4&&Math.abs(x)>lim){d-=Math.sign(x)*Math.min(Math.abs(x)-lim,9*dt);if(vd*x>0)vd*=-.2}}
  if(a.rail&&P.y>q.y-.3&&P.y<q.y+1.3&&Math.abs(d)<hw+.4){const lim=hw-.22-R;if(Math.abs(d)>lim){d=Math.sign(d)*lim;if(vd*d>0){if(Math.abs(vd)>3)sfx.bump(Math.abs(vd)*.5);vd*=-.35}}}
  // しかけ
  for(const o of L.objs){if(o.dead||o.got||o.st!==a.st||Math.abs(o.s-S)>4)continue;const ds=S-o.s,oq=at(o.s),y=P.y-oq.y-rise(oq,o.d||0);
    let ns=0,nd=0,pen=0,ovs=0,ovd=0;
    const circ=(cs,cd,r)=>{const x=S-cs,z=d-cd,l=Math.hypot(x,z)||1e-4;if(l<r+R){ns=x/l;nd=z/l;pen=r+R-l}};
    if(o.k==='c'){if(ds*ds+(d-o.d)**2<1.1&&Math.abs(y-.7)<1.3){o.dead=1;o.g.visible=false;gain(o,1);sfx.coin();buzz(10)}continue}
    if(o.k==='tornado'){if(!(run.calm>0)&&!(run.assist&&o.to<0)&&Math.hypot(ds,d-tpos(o))<(o.amp?1.35:2.7)&&y<4){whirl(o);return}continue}
    if(o.k==='check'){if(ds>0&&!o.on&&ground)passFlag(o);continue}
    if(o.k==='rocket'){if(ds*ds+(d-o.d)**2<(run.assist?5:1.9)&&Math.abs(y-.7)<1.8)grab(o);continue}
    if(o.k==='ring'){if(!o.on&&Math.abs(ds)<.6&&Math.abs(d)<2.3&&Math.abs(y-R-o.y)<2.4){o.on=.001;gain(o,3);sfx.ring();buzz(20)}continue}
    if(o.k==='launch'){if(ground&&Math.abs(ds)<1.4){vs=o.v;if(!run.fly){run.fly=1;run.from=o.s+1.3;sfx.launch();buzz(40)}}continue}
    if(o.k==='boost'){if(ground&&Math.abs(ds)<1.5&&Math.abs(d-o.d)<1.5){if(!o.hot)sfx.boost();o.hot=1;vs=Math.max(vs,14.5)}else o.hot=0;continue}
    if(o.k==='stomp'){const e=extAt(o,T),yb=3.7*(1-e);if(yb<2*R+.1&&y<yb+1.6&&Math.abs(d)<o.hw+.2){
        if(Math.abs(ds)<1.1){if(!o.hit){o.hit=1;sfx.press();buzz(60);say('ぺちゃん！',.8)}if(run.assist){const g=ds>.3?1:-1;S+=g*12*dt;vs=g*6}else{const g=Math.sign(d)||1;d+=g*15*dt;vd=g*11;vs*=.9}} // はさまれたら横へはじき出す
        else if(Math.abs(ds)<1.1+R){const g=Math.sign(ds);S+=g*(1.1+R-Math.abs(ds));if(vs*g<0)vs*=-.4}}else o.hit=0;continue}
    if(y>2.1)continue;
    if(o.k==='post')circ(o.s,o.d,o.rad||.45);
    else if(o.k==='push'){const c=o.amp*Math.sin(T*o.sp+o.ph);ovd=rate*o.amp*o.sp*Math.cos(T*o.sp+o.ph);const x=clamp(ds,-.6,.6),z=clamp(d-c,-1,1),l=Math.hypot(ds-x,d-c-z);if(l<R){if(l>1e-4){ns=(ds-x)/l;nd=(d-c-z)/l;pen=R-l}else{nd=Math.sign(d-c)||1;pen=R+1-Math.abs(d-c)}}}
    else if(o.k==='piston'){const f=faceOf(o,o.hw,T),lo=o.side>0?f:-o.hw-5,hi=o.side>0?o.hw+5:f,x=clamp(ds,-1.15,1.15),z=clamp(d,lo,hi),l=Math.hypot(ds-x,d-z);ovd=clamp((f-faceOf(o,o.hw,T-dT))/dt,-13,13);if(l<R){if(l>1e-4){ns=(ds-x)/l;nd=(d-z)/l;pen=R-l}else{nd=-o.side;pen=Math.min(.5,R+Math.abs(d-f))}}}
    else if(o.k==='spin'){const A=T*o.sp,ud=Math.cos(A),us=-Math.sin(A)*-1,e=clamp(ds*us+(d-o.d)*ud,-(o.len-.2),o.len-.2);circ(o.s+us*e,o.d+ud*e,.3);if(pen){ovs=rate*Math.cos(A)*o.sp*e;ovd=-rate*Math.sin(A)*o.sp*e}else circ(o.s,o.d,.5)}
    else if(o.k==='pend'){const A=o.amp/5*Math.sin(T*o.sp+o.ph),c=5*Math.sin(A),yy=o.H-5*Math.cos(A);ovd=rate*o.amp*o.sp*Math.cos(T*o.sp+o.ph);const z=y-yy,r2=(.85+R)**2-z*z;if(r2>0)circ(o.s,c,Math.sqrt(r2)-R)}
    if(pen>0){S+=ns*pen;d+=nd*pen;const vn=(vs-ovs)*ns+(vd-ovd)*nd;if(vn<0){vs-=1.55*vn*ns;vd-=1.55*vn*nd;if(vn<-1.5){sfx.bump(-vn);buzz(20)}}}
  }
  q=at(S);const s2=Math.sin(q.h),c2=Math.cos(q.h);
  const old=at(near(S,stOf(S)));P.x=q.x+c2*d+(S>=(L.p.length-1)*STEP-.01?(P.x-old.x-c2*((P.x-old.x)*c2+(P.z-old.z)*s2)):0);P.z=q.z+s2*d+(S>=(L.p.length-1)*STEP-.01?(P.z-old.z-s2*((P.x-old.x)*c2+(P.z-old.z)*s2)):0);
  Vv.x=s2*vs+c2*vd;Vv.z=-c2*vs+s2*vd;Vv.y-=G*dt;
  P.x+=Vv.x*dt;P.z+=Vv.z*dt;P.y+=Vv.y*dt;
  // 床
  const st=a.st,s3=S+vs*dt,g=at(clamp(s3,st.s0,st.s1)),dn=d+vd*dt,o2=g.a.mov?moff(g.a.mov):0,inside=(s3>=st.s0-.2||st.in.length>0)&&(s3<=st.s1+.1||st.out.length>0)&&!g.a.gap&&!(g.a.crumb&&L.crumbs.get(g.a.seg).t>g.a.crumb)&&Math.abs(dn-o2)<=g.a.w/2+.05;
  const top=g.y+rise(g,dn)+R;ground=false;
  // 床の正面にぶつかったら、すり抜けずにはね返る
  if(inside&&a.gap&&vs>0&&P.y<=top-.75&&P.y>g.y-TH-.2){P.x-=Vv.x*dt*2;P.z-=Vv.z*dt*2;const v=vs*1.3;Vv.x-=s2*v;Vv.z+=c2*v;sfx.bump(vs*.6)}
  else   if(inside&&P.y<=top+(run.was?.05:0)&&P.y>top-.75){const vf=g.slope*vs+grad(g,dn)*vd,imp=vf-Vv.y;P.y=top;ground=true;
    if(run.fly&&S>run.from+3){run.fly=0;shake=1;sfx.land();buzz(50);say(`${Math.round(S-run.from)}m ジャンプ！`,1.3)}
    if(g.a.tramp){Vv.y=g.a.tramp;ground=false;run.hop=1;L.tramps.get(g.a.seg).t=0;sfx.tramp();buzz(15)}else if(run.hop=0,g.a.crumb&&L.crumbs.get(g.a.seg).t<0&&(L.crumbs.get(g.a.seg).t=0,sfx.crack()),imp>5){Vv.y=vf+imp*.25;sfx.bump(imp*.6);ground=false}else Vv.y=Math.max(Vv.y,vf)}
  run.was=ground;if(ground&&run.rk&&state==='play')charge(Math.hypot(vs,vd)*dt);
  if(run.assist&&state==='play'&&P.y<g.y+rise(g,clamp(dn,-g.a.w/2,g.a.w/2))-2.2)rescue(dn);
  else if(P.y<g.y-9){fell()}
  if(state==='play'){run.time+=dt/spd();if(S>=L.goal&&P.y>g.y-.5)won()}
}
function fell(){if(state==='won')return;run.falls++;run.hop=0;run.fly=0;run.loop=run.tor=null;L.crumbs.forEach(c=>c.t=-1);sfx.fall();buzz(60);spawn(run.check);snap();say('もう一回！',.9);
  const k=fkey();fails[k]=(fails[k]||0)+1;if(save.help==='ask'&&!run.assist&&fails[k]>=ASK){fails[k]=0;ask()}}
const nextFlag=()=>L.objs.filter(o=>o.k==='check'&&(o.st.must||o.st===stOf(run.check))&&rem(o.s)<rem(run.check)-.5).sort((a,b)=>rem(b.s)-rem(a.s))[0];
function ask(){state='pause';msgT=0;$('msg').textContent='';drag=null;$('skip').textContent=nextFlag()?'つぎの はたまで とばす':'ゴールの まえまで とばす';show('ask')}
function skip(){const o=nextFlag();delete fails[fkey()];L.objs.forEach(c=>{if(c.k==='check'&&(!o||rem(c.s)>=rem(o.s))){c.on=1;c.flags.forEach(f=>f.material.color.set('#ff4f38'))}});run.check=o?o.s:L.goal-2.5;run.hop=run.fly=0;run.loop=run.tor=null;spawn(run.check);snap();sfx.check();resume()}
// ---------- 進行 ----------
let msgT=0;
function say(t,sec=1,small){const m=$('msg');m.textContent=t;if(small){const s=document.createElement('small');s.textContent=small;m.append(s)}msgT=sec}
const show=(id)=>{for(const i of['menu','hud','psheet','win','ask'])$(i).hidden=i!==id&&!(i==='hud'&&id!=='menu')};
function begin(){build(save.stage);run={coins:0,must:0,falls:0,time:0,check:2,total:L.objs.reduce((n,o)=>n+(!o.st.must?0:o.k==='c'?1:o.k==='ring'?3:0),0)};T=0;setAssist(save.help==='on');spawn(2);snap();conf.visible=false;state='ready';ready=1.5;drag=null;show('hud');
  say(L.def.name,1.5,mode==='tilt'?'楽な角度で持ってください':'画面をなぞると、その方向へ転がります')}
let ready=0;
function pause(){if(state!=='play'&&state!=='ready')return;state='pause';$('tiltset').hidden=mode!=='tilt';drawSet();show('psheet')}
function resume(){show('hud');state='ready';ready=1;say('いくよ',1,mode==='tilt'?'いまの角度が基準になります':'')}
function menu(){state='menu';save.stage=clamp(save.stage,0,LEVELS.length-1);build(save.stage);run={coins:0,falls:0,time:0,check:7};T=0;spawn(7);P.y=at(7).y+R;conf.visible=false;show('menu');drawMenu()}
function won(){state='won';winT=1.7;sfx.goal();buzz([30,40,60]);burst();say('ゴール！',1.6);
  const st=1+(run.falls===0)+(run.must>=run.total);run.st=st;save.coins+=run.coins;delete fails[fkey()];save.stars[L.n]=Math.max(save.stars[L.n]||0,st);store()}
const stars=(n)=>{const f=document.createDocumentFragment();for(let i=0;i<3;i++){const e=document.createElement(i<n?'b':'span');e.textContent='★';f.append(e)}return f};
function winSheet(){$('wstars').replaceChildren(stars(run.st));
  $('wlist').replaceChildren(...[['ゴールした','★'],[`落ちた回数 ${run.falls}`,run.falls?'':'★'],[`コイン ${run.must} / ${run.total}`+(run.coins>run.must?`（寄り道 +${run.coins-run.must}）`:''),run.must>=run.total?'★':''],[`タイム ${run.time.toFixed(1)}秒`,'']].map(([a,b])=>{const l=document.createElement('li'),x=document.createElement('span'),y=document.createElement('span');x.textContent=a;y.textContent=b;y.style.color='#e58a00';l.append(x,y);return l}));
  $('next').hidden=L.n>=LEVELS.length-1||L.n===29;show('win')}
function drawMenu(){$('speed').replaceChildren(...SPEED.map(([n],i)=>{const b=document.createElement('button');b.id='sp'+i;b.textContent=n;b.setAttribute('aria-pressed',i===save.speed);b.onclick=()=>{save.speed=i;store();drawMenu()};return b}));
  $('stname').textContent=LEVELS[save.stage].name;$('bank').textContent=save.coins;
  const pg=Math.floor(save.stage/PAGE);$('pages').replaceChildren(...Array.from({length:Math.ceil(LEVELS.length/PAGE)},(_,i)=>{const b=document.createElement('button');b.id='pg'+i;b.textContent=WORLD[i];b.setAttribute('aria-pressed',i===pg);b.onclick=()=>{let j=LEVELS.findIndex((l,n)=>n>=i*PAGE&&unlocked(n)&&!save.stars[n]);if(j<0||j>=(i+1)*PAGE)j=i*PAGE;if(!unlocked(j))j=LEVELS.findIndex((l,n)=>n>=i*PAGE&&unlocked(n));save.stage=j;store();menu()};return b}));
  $('stages').replaceChildren(...LEVELS.map((l,i)=>{if(Math.floor(i/PAGE)!==pg)return null;const b=document.createElement('button');b.id='st'+i;b.textContent=i+1;b.setAttribute('aria-label',`ステージ${i+1} ${l.name}`);b.setAttribute('aria-pressed',i===save.stage);b.disabled=!unlocked(i);const s=document.createElement('span');s.className='stars';s.append(stars(save.stars[i]||0));b.append(s);b.onclick=()=>{save.stage=i;store();menu()};return b}).filter(Boolean));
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
function snap(){lcam=0;yaw=ah(3).h;lookY=at(S).y;fov=0;camera(1)}
// 道の上の点と、その場所の上向き・前向き（ループの中でも使える）
const frame=s=>{const q=at(s);if(q.a.loop){const l=loopPose(s,0,0);return{p:new V3(l.x,l.y,l.z),n:new V3(...l.n),t:new V3(...l.tan),h:l.h}}return{p:new V3(q.x,q.y,q.z),n:new V3(0,1,0),t:new V3(Math.sin(q.h),q.slope,-Math.cos(q.h)).normalize(),h:q.h}};
const loopSpan=()=>{if(!L.spans){L.spans=[];L.p.forEach((q,i)=>{const z=L.spans.at(-1);if(q.loop){if(z&&z.g===q.loop)z.b=(i+1)*STEP;else L.spans.push({g:q.loop,a:i*STEP,b:(i+1)*STEP,st:q.st})}})}return L.spans};
let lcam=0;const smooth=x=>(x=clamp(x,0,1),x*x*(3-2*x));
// いつもボールの斜め後ろから。後ろへ転がれば後ろ向きに回り、ループでは路面に沿って一緒に回る
function camera(k){const wide=innerWidth>innerHeight,D=(wide?7.8:8.2)+(back+=((run?.fly||run?.rk?.on||run?.tor?1.3:0)-back)*k*.7),H=wide?4.3:5.3,dir=run?.dir||1;
  const q=ah(3.5*dir);yaw+=nrm(q.h-yaw)*k;const ft=dir<0?Math.PI:0;face=k===1?ft:face+(ft-face)*Math.min(1,k*.75);if(Math.abs(face-ft)<.004)face=ft;
  lookY+=((run?.loop?at(run.loop.s0).y:Math.max(P.y-R,at(S).y-3))-lookY)*k*(run?.hop?.45:1);
  const kk=k===1?1:Math.min(1,k*1.6),bq=ah(-D*dir),aq=ah(5*dir);camY+=(Math.max(lookY+H,run?.loop||bq.a.loop?-1e3:bq.y+3.4)-camY)*kk;aimY+=(clamp(run?.loop||aq.a.loop?lookY:aq.y,lookY-6,lookY+4)+.6-aimY)*k;
  const f=(wide?52:64)+clamp(Math.hypot(Vv.x,Vv.y,Vv.z)*spd()-9,0,17)*1.15;fov=fov&&k<1?fov+(f-fov)*k*.6:f;if(Math.abs(cam.fov-fov)>.05){cam.fov=fov;cam.updateProjectionMatrix()}
  if(state==='menu'){const a=T*.12+.5;cam.position.set(P.x+Math.sin(a)*3.6,P.y+1.5,P.z+Math.cos(a)*3.6);cam.up.set(0,1,0);cam.lookAt(P.x,P.y-(wide?0:.55),P.z);return}
  const Y=yaw+face,s=Math.sin(Y),c=Math.cos(Y);camP.set(P.x-s*D,camY,P.z+c*D);cam.position.copy(camP);look.set(P.x+s*4.5,aimY,P.z-c*4.5);const r=inp.x*.045;cam.up.set(c*r,1,s*r);
  let w=0;if(!run?.rk?.on&&!run?.tor&&dir>0){const st=stOf(S);for(const z of loopSpan())if(z.st===st)w=Math.max(w,S<z.a?smooth((9-z.a+S)/7):S<=z.b?1:1-smooth((S-z.b-6)/8))}
  lcam=k===1?w:w>lcam?Math.min(w,lcam+k*2.2):Math.max(w,lcam-k*1.6);
  if(lcam>.002){const st=stOf(S),b=frame(Math.max(st.s0,S-6.8)),o=frame(S),d=(run.loop?run.loop.d:Dn)*.8,rt=new V3(Math.cos(b.h),0,Math.sin(b.h)),e=smooth(lcam);
    cam.position.lerp(b.p.addScaledVector(b.n,1.7+2*(1-e)).addScaledVector(rt,d),e);look.lerp(o.p.clone().addScaledVector(o.t,3).addScaledVector(o.n,1.5).addScaledVector(rt,d),e);cam.up.lerp(b.n.add(o.n).normalize(),e).normalize()}
  if(shake>.02&&!calm){cam.position.y+=Math.sin(T*70)*.28*shake;shake*=.9}
  cam.lookAt(look)}
const gust=new THREE.InstancedMesh(new THREE.BoxGeometry(1,.045,.045),new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.75,depthWrite:false}),34);gust.frustumCulled=false;scene.add(gust);
function drawWind(){const M=new THREE.Matrix4(),q0=new THREE.Quaternion(),Y=new V3(0,1,0);for(let i=0;i<34;i++){const x=(i*7.3)%30-6,q=ah(x),w=q.a.wind;let len=0;
    if(w&&state!=='menu'){const u=((T*(.95+(i%5)*.12)+i*.37)%1),d=(u*2-1)*8*Math.sign(w);len=2.6*Math.sin(Math.PI*u)*Math.min(1,Math.abs(w)/7);q0.setFromAxisAngle(Y,-q.h);M.compose(new V3(q.x+Math.cos(q.h)*d,q.y+.5+(i*1.7)%3.2,q.z+Math.sin(q.h)*d),q0,new V3(Math.max(.01,len),1,1))}
    if(!(len>.01))M.makeScale(0,0,0);gust.setMatrixAt(i,M)}gust.instanceMatrix.needsUpdate=true}
function drawRocket(dt){const r=run.rk,play=state!=='menu';if(rkOut.t<1.4&&state!=='pause')rkOut.t+=dt;rk3.visible=play&&(!!r||rkOut.t<1.4);if(!rk3.visible)return;
  const h=ah(1).h,sn=Math.sin(h),cs=Math.cos(h),fl=rk3.flame,j=.85+Math.random()*.3;rk3.rotation.order='YXZ';
  if(!r){rkOut.v.y+=16*dt;rk3.position.addScaledVector(rkOut.v,dt);rk3.rotation.x+=(1.2-rk3.rotation.x)*dt*4;fl.visible=true;fl.scale.set(j,j,j);return} // 着地後、ロケットだけ飛んでいく
  const k=clamp(r.on?r.t*4:0,0,1),up=clamp(Vv.y*.045,-.4,.55),z=.5+k*.75; // 背中 → 足元へ
  rk3.scale.setScalar(z);rk3.rotation.set(.55*(1-k)+up*k,-h,-inp.x*.45*k);
  rk3.position.set(P.x-sn*.62*(1-k),P.y+.52*(1-k)-(R+.5)*k,P.z+cs*.62*(1-k));
  if(run.loop?.n){const n=new V3(...run.loop.n),t=Vv.clone().normalize(),x=new V3().crossVectors(t,n);rk3.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,n,t.clone().negate()));rk3.position.copy(P).addScaledVector(t,-.62).addScaledVector(n,.52)}
  fl.visible=!!r.on||r.f>.55;const p=r.on?(r.land?.6:1.1):(r.f-.5)*.7;fl.scale.set(p*j,p*j,p*j*1.1)}
function draw(dt){
  if(state==='menu')T+=dt;
  for(const m of L.movers||[]){const o=moff(m.mov);m.m.position.set(Math.cos(m.h)*o,0,Math.sin(m.h)*o)}
  L.crumbs.forEach((c,g)=>{const e=c.t-g.crumb;c.m.visible=e<1.6;c.m.position.set(c.t>0&&e<0?Math.sin(T*55)*.05:0,e>0?-11*e*e:0,0)});
  L.tramps.forEach(c=>{c.m.position.y=c.t<1.2?-.3*Math.exp(-c.t*4)*Math.cos(c.t*20):0});
  {const q=at(S),d=(P.x-q.x)*Math.cos(q.h)+(P.z-q.z)*Math.sin(q.h),o=q.a.mov?moff(q.a.mov):0,my=q.y+rise(q,d);mark.visible=state!=='menu'&&!ground&&!run.loop&&!run.tor&&P.y-R-my>.25&&!q.a.gap&&Math.abs(d-o)<q.a.w/2;if(mark.visible)mark.position.set(P.x,my+.05,P.z)}
  { // 飛んでいる間と高速時の残像
    const on=state==='play'&&(run.fly||run.tor||run.rk?.on||Math.hypot(Vv.x,Vv.z)*spd()>16);if(state!=='pause'){tp.unshift({x:P.x,y:P.y,z:P.z,on});tp.length=Math.min(tp.length,24)}
    const M=new THREE.Matrix4();for(let i=0;i<12;i++){const q=tp[i*2+1],z=q&&q.on&&state!=='menu'?.42*(1-i/12):0;M.makeScale(z,z,z);if(q)M.setPosition(q.x,q.y,q.z);trail.setMatrixAt(i,M)}trail.instanceMatrix.needsUpdate=true}
  drawRocket(dt);drawWind();for(const b of L.belts)b.t.offset.x=(b.v*T)%1;
  for(const o of L.objs){if(o.dead)continue;
    if(o.got){if(state!=='pause')o.got+=dt;o.g.position.lerp(P,1-Math.exp(-dt*14));if(o.got>.32)o.dead=1,o.g.visible=false;continue}
    if(o.k==='fan'){o.hd.rotation.x=T*13;continue}
    if(o.k==='piston'||o.k==='stomp'){const u=cyc(o,T);if(o.k==='piston')o.hd.position.x=faceOf(o,o.hw,T);else{o.hd.position.y=3.7*(1-extAt(o,T))+.02;const z=(S-o.s)*(run?.dir||1);o.g.visible=!(z>1.8&&z<13&&stOf(S)===o.st)}o.lamp.material.color.set(u>.45&&u<.84?(u*40%1<.5?'#ff2a1a':'#ffffff'):'#5fd36a');continue}
    if(o.k==='sign'){o.g.visible=!(stOf(S)===o.st&&S>o.s-3.5);continue}
    if(o.k==='tornado'){place(o.g,o.s,tpos(o));o.r.forEach((t,i)=>{t.rotation.y=-T*(9-i*.45);t.position.x=Math.sin(T*3.4-i*.55)*.05*i;t.position.z=Math.cos(T*2.9-i*.5)*.05*i});continue}
    if(o.k==='rocket'){o.m.rotation.y=T*1.6;o.m.position.y=Math.sin(T*2.4)*.16;continue}
    if(o.k==='ring'){if(o.on){o.on+=dt;const z=1+o.on*2.5;o.g.scale.set(z,z,z);if(o.on>.35)o.dead=1,o.g.visible=false}else o.g.rotation.z=T}
    if(o.k==='c')o.g.rotation.y=T*2.6+o.s*.4;
    else if(o.k==='push')place(o.g,o.s,o.amp*Math.sin(T*o.sp+o.ph));
    else if(o.k==='spin')o.g.rotation.y=-at(o.s).h+T*o.sp;
    else if(o.k==='pend'){o.g.visible=S-o.s<1.6;o.arm.rotation.z=o.amp/5*Math.sin(T*o.sp+o.ph)}}
  ball.position.copy(P);bubble.visible=!!run.assist&&state!=='menu';if(bubble.visible){const z=run.res?1.25:1+Math.sin(performance.now()/260)*.03;bubble.position.copy(P);bubble.scale.set(z,z,z)}const v=Math.hypot(Vv.x,Vv.z);if(v>.01&&freeze<=0&&state!=='menu'&&state!=='pause'&&!run.rk?.on){if(run.loop?.n){const n=run.loop.n;ax.set(n[1]*Vv.z-n[2]*Vv.y,n[2]*Vv.x-n[0]*Vv.z,n[0]*Vv.y-n[1]*Vv.x).normalize()}else ax.set(-Vv.z,0,Vv.x).multiplyScalar(-1/v);Q.setFromAxisAngle(ax,(run.loop?run.loop.v:v)*dt/R);ball.quaternion.premultiply(Q)}
  camera(1-Math.exp(-dt*4.5*Math.sqrt(spd())));
  sun.target.position.copy(P);sun.position.set(P.x-9,P.y+24,P.z+7);
  if(conf.visible){const M=new THREE.Matrix4(),e=new V3(1,1,1),q=new THREE.Quaternion();cp.forEach((c,i)=>{c.v.y-=9*dt;c.v.multiplyScalar(Math.exp(-dt*.9));c.p.addScaledVector(c.v,dt);c.r.x+=dt*5;c.r.y+=dt*3;conf.setMatrixAt(i,M.compose(c.p,q.setFromEuler(c.r),e))});conf.instanceMatrix.needsUpdate=true}
  if(msgT>0){msgT-=dt;if(msgT<=0)$('msg').textContent=''}
  if(!$('hud').hidden){$('prog').style.width=clamp((1-rem(S)/L.rem0)*100,0,100)+'%';$('coins').textContent=run.coins;const rk=run.rk;$('fuel').hidden=!rk;if(rk){const f=rk.on?clamp(1-rk.t/FLY,0,1):rk.f;$('fuelb').style.width=f*100+'%';$('fuel').className=rk.on?'on':'';$('fuelt').textContent=rk.on?(rk.land||rk.t>FLY?'もうすぐ ちゃくち':'ひこう中'):rk.f>=1?'まんタン':'はしって ためよう'}$('dot').style.transform=`translate(${inp.x*25}px,${-inp.y*25}px)`}
  if(roll&&ac){const jet=run.rk?.on||run.tor||at(S).a.wind,on=(ground||jet)&&state==='play'&&!save.mute;roll.gain.setTargetAtTime(on?(jet?(run.rk?.on||run.tor?.85:.5):clamp(v*.05,0,.6)):0,ac.currentTime,.06);roll.f.frequency.setTargetAtTime(jet?1500:150+v*spd()*50,ac.currentTime,.08)}
  gl.render(scene,cam)}
let last=0,acc=0;
function tick(dt){readInput();
  if(state==='ready'){ready-=dt;inp.x=inp.y=0;if(ready<=0){zero=raw&&{...raw};state='play';say('スタート！',.7)}}
  if(state==='play'||state==='won'){acc+=dt*spd();while(acc>=1/120){step(1/120);acc-=1/120}}
  if(state==='won'&&winT>0){winT-=dt;if(winT<=0)winSheet()}}
function loop(n){requestAnimationFrame(loop);const dt=Math.min((n-last)/1000,.05);last=n;watchAudio(performance.now());if(window.__stop)return;tick(dt);draw(dt)}
setSkin(save.skin);menu();requestAnimationFrame(loop);
window.__g={get ac(){return ac},get stale(){return stale},step,draw,tick,inp,save,begin,menu,get L(){return L},get S(){return S},get T(){return T},get P(){return P},get V(){return Vv},get run(){return run},get state(){return state},set state(v){state=v},spawn,at,ah,fwd,stOf,rem,moff,cyc,extAt,get fx(){return fx()},get face(){return face},cam,snap,set yaw(v){yaw=v}};
}
