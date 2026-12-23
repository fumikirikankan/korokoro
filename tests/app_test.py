import subprocess,time,shutil,os
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.makedirs('/tmp/kk',exist_ok=True)
from playwright.sync_api import sync_playwright
shutil.rmtree('/tmp/kk/srv',ignore_errors=True);shutil.copytree('docs','/tmp/kk/srv/game')
P=subprocess.Popen(['python3','-m','http.server','8123','-d','/tmp/kk/srv'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
U='http://localhost:8123/game/'
A=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']
try:
 with sync_playwright() as p:
  b=p.chromium.launch(args=A)
  c=b.new_context(viewport={'width':390,'height':760},user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1')
  g=c.new_page();bad=[];g.on('requestfailed',lambda r:bad.append(r.url));g.on('request',lambda r:bad.append('EXT '+r.url) if 'localhost' not in r.url and not r.url.startswith(('data','blob')) else None);g.on('pageerror',lambda e:print('ERR',e))
  g.goto(U);g.evaluate("navigator.serviceWorker.ready.then(()=>1)");g.wait_for_timeout(1500)
  g.screenshot(path='/tmp/kk/p0.png');g.click('#install');g.wait_for_timeout(200);g.screenshot(path='/tmp/kk/p1.png');g.click('#howclose')
  g.evaluate("localStorage.setItem('korokoro',JSON.stringify({coins:77,own:[0],stars:{0:2}}))")
  P.kill();P.wait();c.set_offline(True)
  g.goto(U);g.wait_for_timeout(1200);print('offline title',g.title(),g.evaluate("[APP_VERSION,document.getElementById('bank').textContent,document.fonts.check('16px \"Mochiy Pop One\"','コロ')]"))
  g.click('#touch');g.wait_for_timeout(2500);print('offline play',g.evaluate('__g.state'));g.screenshot(path='/tmp/kk/p2.png')
  print('bad',bad)
  # 更新
  c.set_offline(False);h=open('/tmp/kk/srv/game/index.html').read();v=g.evaluate('APP_VERSION')
  open('/tmp/kk/srv/game/index.html','w').write(h.replace(v,'NEW-1'));s=open('/tmp/kk/srv/game/sw.js').read();open('/tmp/kk/srv/game/sw.js','w').write(s.replace(v,'NEW-1'))
  P=subprocess.Popen(['python3','-m','http.server','8123','-d','/tmp/kk/srv'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
  g.evaluate("navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>1)");g.wait_for_timeout(3000)
  print('during play',g.evaluate("[__g.state,APP_VERSION]"))
  g.click('#pause');g.click('#home');g.wait_for_timeout(4000);print('after menu',g.evaluate("[APP_VERSION,document.getElementById('bank').textContent]"),g.evaluate("caches.keys()"))
  # manifest の確認
  cd=c.new_cdp_session(g);print('installability',cd.send('Page.getInstallabilityErrors'));m=cd.send('Page.getAppManifest');print('manifest errors',m['errors'])
  b.close()
finally:P.kill()
