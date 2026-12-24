# 音が止まっても復帰するか、実際に波形が出ているかを確かめる
import subprocess,time,os
from playwright.sync_api import sync_playwright
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
P=subprocess.Popen(['python3','-m','http.server','8125','-d','docs'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
# 出力先へのつなぎに計測器をはさむ
HOOK='''const AC=window.AudioContext;window.AudioContext=class extends AC{constructor(...a){super(...a);window.ctx=this}};const C=AudioNode.prototype.connect;AudioNode.prototype.connect=function(d,...a){if(d instanceof AudioDestinationNode){const c=d.context;if(!c.__a){c.__a=c.createAnalyser();C.call(c.__a,d)}return C.call(this,c.__a)}return C.call(this,d,...a)};
window.peak=async ms=>{let m=0;const e=performance.now()+ms;while(performance.now()<e){const c=ctx;if(c?.__a&&c.state==='running'){const b=new Float32Array(2048);c.__a.getFloatTimeDomainData(b);for(const v of b)m=Math.max(m,Math.abs(v))}await new Promise(r=>setTimeout(r,25))}return +m.toFixed(3)}'''
try:
 with sync_playwright() as p:
  b=p.chromium.launch(args=['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'])
  g=b.new_page(viewport={'width':375,'height':600});g.on('pageerror',lambda e:print('ERR',e));g.add_init_script(HOOK);g.goto('http://localhost:8125/');g.wait_for_timeout(600)
  g.evaluate("setInterval(()=>{const e=new Event('deviceorientation');e.beta=window.B??45;e.gamma=0;dispatchEvent(e)},16)")
  # 傾きの許可画面で音が止まる状況を再現
  g.evaluate("DeviceOrientationEvent.requestPermission=async()=>{await ctx.suspend();await new Promise(r=>setTimeout(r,300));return 'granted'};0")
  g.click('#tilt');g.wait_for_timeout(2600);g.evaluate("B=30");print('許可画面のあと',g.evaluate("ctx.state"),'音量',g.evaluate("peak(1500)"))
  g.evaluate("ctx.suspend()");g.wait_for_timeout(500);print('途中で停止',g.evaluate("ctx.state"),'音量',g.evaluate("peak(1000)"))
  g.evaluate("ctx.close()");g.wait_for_timeout(300);g.mouse.click(200,300);print('壊れたあと1タップ',g.evaluate("ctx.state"),'音量',g.evaluate("peak(1500)"))
  g.evaluate("window.old=ctx;Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));Object.defineProperty(document,'hidden',{value:false,configurable:true});document.dispatchEvent(new Event('visibilitychange'))")
  g.click('#resume');print('別アプリから戻る',g.evaluate("[ctx.state,'作り直し',ctx!==old]"));g.wait_for_timeout(1300);g.evaluate("B=15");print('  音量',g.evaluate("peak(1500)"))
  g.click('#pause');g.click('#home');g.click('#snd');print('オフ',g.inner_text('#snd'));g.wait_for_timeout(700);g.screenshot(path='/tmp/snd.png')
  g.evaluate("window.pk=peak(700);0");g.click('#snd');print('オン',g.inner_text('#snd'),'確認音',g.evaluate("pk"))
  b.close()
finally:P.kill()
