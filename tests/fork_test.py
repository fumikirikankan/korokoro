# 分かれ道まわりの確認: 後ろへ戻れるか、旗とばしでゴール前まで進めるか、コースの準備にかかる時間
import subprocess,time,os
from playwright.sync_api import sync_playwright
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P=subprocess.Popen(['python3','-m','http.server','8130','-d','docs'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
with sync_playwright() as p:
  b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']);g=b.new_page();g.on('pageerror',lambda e:print('ERR',str(e)[:300]));g.goto('http://localhost:8130/');g.evaluate('window.__stop=1')
  print('後ろへ',g.evaluate('''()=>{const g=__g,out=[];for(const n of [7,16,19,27,36]){g.save.stage=n;g.begin();for(const t of g.L.sts){if(!t.in.length)continue;g.state='play';g.spawn(t.s0+3);const f=g.run.falls;let ok=0;const hist=[];for(let i=0;i<500&&!ok;i++){const q=g.at(g.S),d=(g.P.x-q.x)*Math.cos(q.h)+(g.P.z-q.z)*Math.sin(q.h),st=g.stOf(g.S);if(st!==t&&t.in.some(o=>o.st===st))ok=1;g.inp.y=-.6;g.inp.x=Math.max(-1,Math.min(1,((t.in.length>1||t.w0?t.in[0].d:0)-d)));g.step(1/120)}out.push(n+t.n+':'+(ok&&g.run.falls===f?'ok':'NG'))}}return out.join(' ')}'''))
  for n in (7,16,19,27,36):
    print('とばす',n+1,g.evaluate('''n=>{const g=__g;g.save.stage=n;g.begin();g.state='play';const r=[];for(let i=0;i<30;i++){const a=g.run.check;document.getElementById('skip').click();r.push(Math.round(g.rem(g.run.check)));if(r.at(-1)<4)break}return r.join('>')}''',n))
  print('準備時間ms',g.evaluate("[0,16,27,29].map(n=>{const a=performance.now();__g.save.stage=n;__g.begin();return Math.round(performance.now()-a)})"))
  # 前の版のセーブの引き継ぎ: コイン・ボール・遊べる範囲は残り、星は新しいコースで集め直す
  g.evaluate("localStorage.setItem('korokoro',JSON.stringify({coins:123,own:[0,2],skin:2,stars:{0:3,1:2,2:1},stage:5}))");g.reload();g.wait_for_timeout(500);print('引き継ぎ',g.evaluate("[__g.save.coins,__g.save.own,__g.save.skin,__g.save.stars,__g.save.reach,[...document.querySelectorAll('#stages button')].map(b=>b.disabled?'x':'o').join('')]"))
  # 1つ前の版（全30コース）からの引き継ぎ: 星は同じコースについていく
  g.evaluate("localStorage.setItem('korokoro',JSON.stringify({coins:50,ver:2,reach:3,stage:12,stars:{0:3,10:2,20:1}}))");g.reload();g.wait_for_timeout(500);print('引き継ぎ2',g.evaluate("[__g.save.coins,JSON.stringify(__g.save.stars),__g.save.stage,__g.save.speed]"))
  # 速さの設定で、実際の時間あたりに進む距離が変わるか
  for sp in range(4):
    g.evaluate("sp=>{window.__stop=1;__g.save.speed=sp;__g.save.stage=31;__g.begin();__g.state='play';__g.spawn(3);dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowUp'}));for(let i=0;i<240;i++)__g.tick(1/60)}",sp);print('はやさ',sp,'4秒で',round(g.evaluate("__g.S-3"),1),'m')
  b.close()
P.kill()
