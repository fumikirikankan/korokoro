# 全ステージを自動でプレイし、クリアできるかを確かめる（ふつうの操作と、おたすけモード＋でたらめな操作）
import subprocess,time,os,sys
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P=subprocess.Popen(['python3','-m','http.server','8126','-d','docs'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
from playwright.sync_api import sync_playwright
BOT='''([n,spd,pol,sp])=>{const g=__g;g.save.stage=n;g.save.speed=sp;g.begin();g.state='play';let t=0,fs=[],lf=0,cd=0,hist=[];
const dt=1/120;let tgt=null,pv=0,A=[],got=0,had=false,on=false,lt=0;
while(g.state==='play'&&t<240){const L=g.L,q=g.at(g.S),f=g.ah(1.5);const c=Math.cos(q.h),s=Math.sin(q.h);const d=(g.P.x-q.x)*c+(g.P.z-q.z)*s,vs=g.V.x*s-g.V.z*c,vd=g.V.x*c+g.V.z*s;
let td=0,ts=spd;const a=f.a;if(a.mov)td=g.moff(a.mov);
const st=g.stOf(g.S);
let go=L.objs.filter(o=>!o.wedge&&o.st===st&&!['fan','sign','tornado'].includes(o.k)&&o.s>g.S-.3&&o.s<g.S+3.2&&!'c check boost ring launch rocket piston stomp'.includes(o.k)).sort((a,b)=>a.s-b.s)[0];
const rq=L.objs.find(o=>o.k==='rocket'&&!o.dead&&o.st===st&&o.s>g.S&&o.s<g.S+8);if(rq)td=rq.d;
if(go){const w=q.a.w/2-.6;
 if(go.k==='post')td=go.d>0?go.d-1.5:go.d+1.5;
 else{const tt=g.T+.35;if(go.k==='spin'){td=Math.sign(go.sp)*(w-.1); const A=((tt*go.sp)%Math.PI+Math.PI)%Math.PI; ts=6;if(go.s-g.S>1.2&&Math.abs(Math.sin(A))<.75)ts=0}
 else{const x=go.amp*Math.sin(tt*go.sp+go.ph);td=x>0?-w:w;if(go.s-g.S>1.4&&Math.abs(x)<go.amp*.55)ts=0}}}
const pr=L.objs.find(o=>(o.k==='piston'||o.k==='stomp')&&o.st===st&&o.s>g.S-1.9&&o.s<g.S+8);
if(pr){const u=g.cyc(pr,g.T),left=(.655-u)*pr.per,need=(pr.s+1.9-g.S)/Math.max(vs,4.5);ts=Math.min(ts,8);if(pr.s-g.S>2.1&&!(u<.6&&left>need+.1))ts=pr.s-g.S>3.6?Math.min(ts,(pr.s-g.S-2.6)*1.6):0;else if(pr.s-g.S<=2.1)ts=9}
const tn=L.objs.find(o=>o.k==='tornado'&&o.st===st&&o.to<0&&o.s>g.S-1.5&&o.s<g.S+4.5);
if(tn){const x=tn.d+tn.amp*Math.sin((g.T+.35)*tn.sp+tn.ph),w=q.a.w/2-.55;td=x>0?-w:w;if(tn.s-g.S>2.2&&Math.abs(x)<1)ts=0}
if(st.out.length>1&&g.S>st.s1-10){const k=st.out.map(o=>o.st),i=k.findIndex(a=>a.back);let c=i>=0?((k[i].known||pol!==1)?1-i:i):pol===1?1:0;td=st.out[c].d}
const up=g.ah(4);if([0,3,6,9].some(x=>{const z=g.ah(x).a;return z.gap||z.seg.lin||z.seg.kick}))ts=17;
const nxt=g.ah(2.5);
if(nxt.a.tramp&&!g.run.hop){ts=4;if(nxt.a.mov)td=g.moff(nxt.a.mov)}
if(g.run.hop){ if(tgt==null||g.V.y>pv+3){const segs=[];L.p.forEach((p,i)=>{const z=segs.at(-1);if(z&&z.seg===p.seg)z.b=i*.5;else segs.push({seg:p.seg,a:i*.5,b:i*.5,p})});
  const k=segs.findIndex(z=>g.S>=z.a&&g.S<z.b+.5);const z=segs.slice(k+1).find(z=>!z.p.gap);const own=k>=0&&segs[k].p.tramp?segs[k]:null;const tt=(g.V.y+Math.sqrt(Math.max(0,g.V.y**2+44*(g.P.y-z.p.y-.5))))/22,c1=z.p.tramp?(z.a+z.b)/2:z.a+1.2,mx=vs*tt+.5*16*tt*tt*.76+.9;
  const dz=z.p.mov?z.p.mov[0]*Math.sin((g.T+tt)*z.p.mov[1]):0; tgt=(own&&(c1-g.S>mx||Math.abs(dz-d-vd*tt)>5))?own:z}
  const y=tgt.p.y+.5,D=g.V.y**2+44*(g.P.y-y),tl=D>0?(g.V.y+Math.sqrt(D))/22:.1,cs=tgt.p.tramp?(tgt.a+tgt.b)/2+(g.S>=tgt.a-.5?1:0):tgt.a+1.2;
  ts=(cs-g.S)/Math.max(tl,.08)+.6;td=tgt.p.mov?tgt.p.mov[0]*Math.sin((g.T+tl)*tgt.p.mov[1]):0}else tgt=null;pv=g.V.y;
if(q.a.seg.deg&&!q.a.seg.bank)ts=Math.min(ts,6);if(f.a.w<2.6&&!f.a.gap)ts=Math.min(ts,L.def.ice?5:7);if(q.a.cyl||f.a.cyl)ts=Math.min(ts,6);if(q.a.seg.bank)ts=Math.min(ts,11);
g.inp.x=Math.max(-1,Math.min(1,(td-d)*1.6-vd*.55-(q.a.wind||0)/14*(.62+.38*Math.sin(g.T*1.5))-(q.a.conv?q.a.conv[0]*3/14:0)+(q.a.cyl?-12.1*d/Math.sqrt(q.a.cyl**2-Math.min(d*d,q.a.cyl**2*.86))/14:0)))*g.fx;g.inp.y=Math.max(-1,Math.min(1,(ts-vs)*.6-(q.a.conv?q.a.conv[1]*1.3/13:0)))*g.run.cy;
const rf=g.run.falls,ps=g.S;g.step(dt);t+=dt;const K=g.run.rk;if(K&&!had)got++;if(K&&K.on&&!on)A.push([+g.S.toFixed(0)]);if(on&&!(K&&K.on))A.at(-1).push(+g.S.toFixed(0),+lt.toFixed(1));had=!!K;on=!!(K&&K.on);lt=K?K.t:lt;if(g.run.falls>rf)fs.push(+ps.toFixed(1));if(fs.length>25)break}
return {n,state:g.state,t:+t.toFixed(1),falls:fs,S:+g.S.toFixed(1),goal:g.L.goal,rockets:got+'/'+g.L.objs.filter(o=>o.k==='rocket').length,flights:JSON.stringify(A),rings:g.L.objs.filter(o=>o.k==='ring'&&o.on).length+'/'+g.L.objs.filter(o=>o.k==='ring').length,path:g.L.sts.filter(t=>t.known).length,must:g.run.must,coins:g.run.coins+'/'+g.run.total}}'''
KID='''([n,seed])=>{const g=__g;g.save.stage=n;g.save.speed=1+seed%3;g.save.help='on';g.begin();g.state='play';let t=0,loops=0,lb=1e9,A=[],got=0,had=false,on=false,lt=0,r=seed*991+7,x=0,mx=0,ms=0;const R=()=>(r=r*16807%2147483647)/2147483647;const slow=[];
for(let k=0;g.state==='play'&&t<400;k++){if(k%45==0)x=(R()*2-1);g.inp.x=x;g.inp.y=1;if(k%600>540)g.inp.y=-.5;g.step(1/120);t+=1/120;const K=g.run.rk;if(K&&!had)got++;if(K&&K.on&&!on)A.push([+g.S.toFixed(0)]);if(on&&!(K&&K.on))A.at(-1).push(+g.S.toFixed(0),+lt.toFixed(1));had=!!K;on=!!(K&&K.on);lt=K?K.t:lt;if(lb-g.rem(g.S)>3||g.rem(g.S)-lb>20){lb=g.rem(g.S);if(t-mx>12)slow.push([+g.S.toFixed(0),+(t-mx).toFixed(0)]);mx=t}}
g.save.help='ask';return {n,state:g.state,t:+t.toFixed(0),falls:g.run.falls,flights:JSON.stringify(A),S:+g.S.toFixed(0),slow}}'''
CHK='''()=>{const p=__g.L.p;let m=1e9,w;for(let i=0;i<p.length;i+=2)for(let j=i+40;j<p.length;j+=2){const D=Math.hypot(p[i].x-p[j].x,p[i].z-p[j].z);if(D<m){m=D;w=[i,j]}}return [m.toFixed(1),w]}'''
with sync_playwright() as p:
  b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
  pg=b.new_page(viewport={'width':390,'height':760})
  pg.on('console',lambda m:print('LOG',m.text[:200]) if m.type=='error' else None);pg.on('pageerror',lambda e:print('ERR',e))
  pg.goto('http://localhost:8126/');pg.evaluate('window.__stop=1')
  import json
  ng=0
  def show(tag,k):
    global ng
    bad=k['state']!='won' or k['falls'];ng+=bool(bad)
    if bad or '-v' in sys.argv:print('NG' if bad else 'ok',tag,json.dumps(k,ensure_ascii=False)[:420])
  R=range(40) if '-hard' not in sys.argv else range(20,30)
  for n in R:
    for spd,pol,sp in ((7,0,1),(7,1,1),(12,0,1),(7,0,3)) if n in (7,16,19,27,36) else ((7,0,1),(12,0,1),(7,0,3)):show(f'normal{spd}/{pol}/速さ{sp}',pg.evaluate(BOT,[n,spd,pol,sp]))
  for n in R:
    for sd in range(1,4):show(f'kid{sd}',pg.evaluate(KID,[n,sd]))
  print('問題の数:',ng)
  # 画面の確認用
  SHOT='''([n,phase])=>{const g=__g;g.save.stage=n;g.begin();g.state='play';document.getElementById('msg').textContent='';const o=g.L.objs.filter(o=>o.k==='rocket')[0];g.spawn(o.s-(phase?1:7));g.snap();g.inp.x=0;g.inp.y=.8;let k=0;
  if(phase){g.P.x+=Math.cos(g.at(o.s).h)*o.d;g.P.z+=Math.sin(g.at(o.s).h)*o.d}
  const until=f=>{for(let i=0;i<3000&&!f();i++){const q=g.at(g.S),d=(g.P.x-q.x)*Math.cos(q.h)+(g.P.z-q.z)*Math.sin(q.h);g.inp.x=Math.max(-1,Math.min(1,((phase&&!g.run.rk?o.d:0)-d)*1.2));g.step(1/120);if(i%2)g.draw(1/60)}};
  if(phase===0)until(()=>k++>50);if(phase===1)until(()=>g.run.rk&&g.run.rk.f>.6);if(phase===2)until(()=>g.run.rk?.on&&g.run.rk.t>2);if(phase===3)until(()=>g.run.rk?.land&&g.run.rk.H<1.5);g.draw(1/60)}'''
  os.makedirs('/tmp/kk',exist_ok=True)
  for i,(n,ph) in enumerate([(0,0),(1,1),(1,2),(2,3),(8,2),(9,2),(11,2),(14,1)][:0]):
    pg.evaluate(SHOT,[n,ph]);pg.screenshot(path=f'/tmp/kk/r{i}.png')
  b.close()
P.kill()
