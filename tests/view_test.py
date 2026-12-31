# 視点の確認: 前進・後退・ループ中に、カメラがボールの後ろ（進む向きの反対側）にいるか。画面写真も /tmp/kk に出す
import subprocess,time,os,json
from playwright.sync_api import sync_playwright
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))));os.makedirs('/tmp/kk',exist_ok=True)
P=subprocess.Popen(['python3','-m','http.server','8131','-d','docs'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
JS='''([n,s,back,y,cond,max])=>{const g=__g;g.save.stage=n;g.begin();g.state='play';document.getElementById('msg').textContent='';if(typeof s==='string')s=new Function('g','return '+s)(g);g.spawn(s-back);g.snap();const C=new Function('g','i','return '+cond),out=[];
for(let i=0;i<max;i++){const q=g.at(g.S),d=(g.P.x-q.x)*Math.cos(q.h)+(g.P.z-q.z)*Math.sin(q.h),vd=g.V.x*Math.cos(q.h)+g.V.z*Math.sin(q.h),a=q.a;g.inp.y=typeof y==='number'?y:new Function('g','i','return '+y)(g,i);g.inp.x=Math.max(-1,Math.min(1,(-d*1.6-vd*.5-(a.conv?a.conv[0]*3/14:0)+(a.cyl?-12*d/Math.sqrt(a.cyl**2-Math.min(d*d,a.cyl**2*.86))/14:0))))*g.fx;g.step(1/120);if(i%2)g.draw(1/60);
 const v=Math.hypot(g.V.x,g.V.y,g.V.z);if(i%30===29&&v>3){const c=g.cam.position,dx=g.P.x-c.x,dy=g.P.y-c.y,dz=g.P.z-c.z;out.push(+((dx*g.V.x+dy*g.V.y+dz*g.V.z)/v/Math.hypot(dx,dy,dz)).toFixed(2))}
 if(C(g,i))break}g.draw(1/60);return out}'''
LP="g.L.p.findIndex(q=>q.loop)/2"
OB=lambda k,i=0:f"g.L.objs.filter(o=>o.k==='{k}')[{i}].s"
A=[('前進',30,20,0,.8,'0',240),('後退',31,60,0,"i<60?0:-.8",'0',420),('後退→前へ',31,60,0,"i<60?0:i<400?-.8:i<440?0:-1",'0',760),
('ループ入口',33,LP,14,.8,f'g.S>{LP}+2',900),('ループ中腹',33,LP,14,.8,f'g.S>{LP}+13',900),('ループ頂上',33,LP,14,.8,f'g.S>{LP}+23',900),('ループ下り',33,LP,14,.8,f'g.S>{LP}+34',900),('ループ出口',33,LP,14,.8,f'g.S>{LP}+50',900),
('平均台',20,17,0,.4,'g.S>24',900),('コンベア',11,16,0,.5,'g.S>22',900),('円筒',22,16,0,.4,'g.S>23',900),('押し出し機',13,OB('piston'),7,"g.S>%s-5?0:.4"%OB('piston'),"i>100&&g.extAt(%s,g.T)>.6"%"g.L.objs.find(o=>o.k==='piston')",900),
('プレス機',4,OB('stomp'),7,"g.S>%s-4.5?0:.4"%OB('stomp'),"i>100&&g.extAt(g.L.objs.find(o=>o.k==='stomp'),g.T)>.9",900),('大ループ',18,LP,14,.8,f'g.S>{LP}+16',900)]
from PIL import Image
with sync_playwright() as p:
  b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']);g=b.new_page(viewport={'width':390,'height':760});g.on('pageerror',lambda e:print('ERR',str(e)[:300]));g.goto('http://localhost:8131/');g.wait_for_timeout(600);g.evaluate('window.__stop=1')
  for i,(nm,*a) in enumerate(A):print(nm,'（1に近いほど真後ろ）',g.evaluate(JS,a));g.screenshot(path=f'/tmp/kk/v{i}.png')
  # 後ろ向きに変わる条件。y(秒)で操作を与え、何m戻って、視点がいつ変わるか
  TURN='''([y,sec,kick])=>{const g=__g,r=[];for(let sp=0;sp<4;sp++){g.save.stage=31;g.save.speed=sp;g.begin();g.state='play';g.spawn(60);g.snap();const f=new Function('t','return '+y),k=[1,1.3,1.65,2][sp];let far=0,at=null,s0=null;for(let t=0;t<sec;t+=1/120/k){const q=g.at(g.S),d=(g.P.x-q.x)*Math.cos(q.h)+(g.P.z-q.z)*Math.sin(q.h);g.inp.x=Math.max(-1,Math.min(1,-d*1.5))*g.fx;g.inp.y=f(t);if(kick&&t>.6&&!s0){s0=1;g.V.x-=Math.sin(q.h)*kick;g.V.z+=Math.cos(q.h)*kick}g.step(1/120);far=Math.max(far,60-g.S);if(at===null&&g.run.dir<0)at=+(60-g.S).toFixed(1)}r.push(['ゆっくり','ふつう','はやい','超はやい'][sp]+': '+far.toFixed(1)+'m戻る→'+(at===null?'そのまま':at+'mで後ろ向き'))}g.save.speed=1;return r.join(' / ')}'''
  for nm,a in [('ちょっと下がる(0.7秒)',["t<.5?0:t<1.2?-.7:.8",3,0]),('止めようとして少し戻る',["t<.5?0:t<1.5?-.35:.5",3,0]),('機械に押し戻される',[".6",3,9]),('はっきり戻る',["t<.5?0:-.9",4,0])]:print(nm,g.evaluate(TURN,a))
  g.evaluate("window.__stop=0;__g.save.stage=20;__g.menu()");g.wait_for_timeout(500);g.screenshot(path='/tmp/kk/v14.png')
  g.set_viewport_size({'width':375,'height':547});g.wait_for_timeout(300);g.screenshot(path='/tmp/kk/v15.png');b.close()
P.kill()
o=Image.new('RGB',(8*300,2*585),'#888')
for i in range(16):
  m=Image.open(f'/tmp/kk/v{i}.png');m=m.resize((298,int(m.height*298/m.width)));o.paste(m,(i%8*300,i//8*585))
o.save('/tmp/kk/view.png')
