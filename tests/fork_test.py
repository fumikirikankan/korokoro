# 分かれ道まわりの確認: 後ろへ戻れるか、旗とばしでゴール前まで進めるか、コースの準備にかかる時間
import subprocess,time,os
from playwright.sync_api import sync_playwright
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P=subprocess.Popen(['python3','-m','http.server','8130','-d','docs'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
with sync_playwright() as p:
  b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']);g=b.new_page();g.on('pageerror',lambda e:print('ERR',str(e)[:300]));g.goto('http://localhost:8130/');g.evaluate('window.__stop=1')
  print('後ろへ',g.evaluate('''()=>{const g=__g,out=[];for(const n of [18,19,22,23]){g.save.stage=n;g.begin();for(const t of g.L.sts){if(!t.in.length)continue;g.state='play';g.spawn(t.s0+3);const f=g.run.falls;let ok=0;const hist=[];for(let i=0;i<500&&!ok;i++){const q=g.at(g.S),d=(g.P.x-q.x)*Math.cos(q.h)+(g.P.z-q.z)*Math.sin(q.h),st=g.stOf(g.S);if(st!==t&&t.in.some(o=>o.st===st))ok=1;g.inp.y=-.6;g.inp.x=Math.max(-1,Math.min(1,((t.in.length>1||t.w0?t.in[0].d:0)-d)));g.step(1/120)}out.push(n+t.n+':'+(ok&&g.run.falls===f?'ok':'NG'))}}return out.join(' ')}'''))
  for n in (15,18,19,22,23):
    print('とばす',n+1,g.evaluate('''n=>{const g=__g;g.save.stage=n;g.begin();g.state='play';const r=[];for(let i=0;i<30;i++){const a=g.run.check;document.getElementById('skip').click();r.push(Math.round(g.rem(g.run.check)));if(r.at(-1)<4)break}return r.join('>')}''',n))
  print('準備時間ms',g.evaluate("[0,14,22,23].map(n=>{const a=performance.now();__g.save.stage=n;__g.begin();return Math.round(performance.now()-a)})"))
  b.close()
P.kill()
