# コースの形の検査: 急すぎるカーブ・坂、道どうしのぶつかり。上から見た地図も /tmp/kk/map.png に描く
import subprocess,time,os,json,sys
from playwright.sync_api import sync_playwright
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))));os.makedirs('/tmp/kk',exist_ok=True)
P=subprocess.Popen(['python3','-m','http.server','8128','-d','docs'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
JS='''n=>{const g=__g;g.save.stage=n;g.begin();const p=g.L.p,out={n,len:Math.round(p.length/2),must:g.run.total,st:g.L.sts.map(t=>[t.n,Math.round(t.s1-t.s0),Math.round(t.rem),t.must?'must':'',t.back?'back':''].join(' ').trim()),rad:[],slope:[],hit:[],jump:[]};
const nrm=a=>a-Math.round(a/(2*Math.PI))*2*Math.PI;
for(const t of g.L.sts){let mr=1e9,ms=0;for(let i=t.i0;i<t.i1-1;i++){const a=p[i],b=p[i+1];if(a.loop||b.loop||b.end)continue;const D=Math.hypot(b.x-a.x,b.z-a.z);if(D>.7||D<.3)out.jump.push([t.n,i-t.i0,+D.toFixed(2)]);const dh=Math.abs(nrm(b.h-a.h));if(dh>1e-6)mr=Math.min(mr,D/dh);if(!a.gap)ms=Math.max(ms,Math.abs(b.y-a.y)/D)}if(mr<8.5)out.rad.push([t.n,+mr.toFixed(1)]);if(ms>1.05)out.slope.push([t.n,+ms.toFixed(2)]);
 for(const o of t.out){const a=p[t.i1],b=p[o.st.i0];const f=(b.x-a.x)*Math.sin(a.h)-(b.z-a.z)*Math.cos(a.h);if(Math.abs(f)>.05||Math.abs(b.y-a.y)>.05||Math.abs(nrm(a.h-b.h))>.03)out.jump.push(['link',t.n,o.st.n,f,b.y-a.y,nrm(a.h-b.h)])}}
const H={};for(let i=0;i<p.length;i+=2)for(let j=i+30;j<p.length;j+=2){const a=p[i],b=p[j];if(a.end||b.end||a.gap&&b.gap)continue;const near=(a.st===b.st)?false:(a.st.out.some(o=>o.st===b.st)||b.st.out.some(o=>o.st===a.st)||a.st.in.some(q=>b.st.in.some(r=>r.st===q.st))||a.st.out.some(q=>b.st.out.some(r=>r.st===q.st)));
 const lim=(a.w+b.w)/2+(near?-1.5:.6),D=Math.hypot(a.x-b.x,a.z-b.z),dy=Math.abs(a.y-b.y);if(D<lim&&dy<(a.gap||b.gap?1:6.5)&&!(a.loop&&a.loop===b.loop)){if(near){const ed=Math.min(i-a.st.i0,a.st.i1-i,1e9),ee=Math.min(j-b.st.i0,b.st.i1-j);if(Math.min(ed,ee)<24)continue}const k=a.st.n+'-'+b.st.n;const v=[Math.round(a.st.n?(i-a.st.i0)/2:0),Math.round((j-b.st.i0)/2),+D.toFixed(1),+dy.toFixed(1)];if(!H[k]||v[3]<H[k][3])H[k]=v}}
out.hit=Object.entries(H);out.pts=p.filter((q,i)=>i%2===0).map(q=>[q.x,q.z,q.w,q.gap?1:0,g.L.sts.indexOf(q.st),q.y]);return out}'''
from PIL import Image,ImageDraw
with sync_playwright() as p:
  b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']);g=b.new_page();g.on('pageerror',lambda e:print('ERR',str(e)[:400]));g.goto('http://localhost:8128/');g.evaluate('window.__stop=1')
  im=Image.new('RGB',(1500,1250),'white');d=ImageDraw.Draw(im);C=['#d33','#27c','#2a2','#b6b','#e90','#0aa','#555','#a50']
  for n in range(30):
    o=g.evaluate(JS,n);q=o.pop('pts')
    if "-v" in sys.argv or o['rad'] or o['hit'] or o['jump'] or o['slope']:print(json.dumps(o,ensure_ascii=False))
    if True:
      x0=min(a[0] for a in q);x1=max(a[0] for a in q);z0=min(a[1] for a in q);z1=max(a[1] for a in q);k=225/max(x1-x0,z1-z0);ox=n%6*250+12;oy=n//6*250+18
      for a in q:
        r=max(1,a[2]*k/2);X=ox+(a[0]-x0)*k;Y=oy+(a[1]-z0)*k;d.ellipse([X-r,Y-r,X+r,Y+r],fill='#ddd' if a[3] else C[a[4]%8])
      d.text((ox,oy-14),str(n+1),fill='black')
  im.save('/tmp/kk/map.png');b.close()
P.kill()
