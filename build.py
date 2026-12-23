# src/ から公開用の docs/ を作る。必要: pip install fonttools brotli playwright
import re,os,shutil,hashlib,json,subprocess,datetime,glob,sys
os.chdir(os.path.dirname(os.path.abspath(__file__)));O='docs';shutil.rmtree(O,ignore_errors=True);os.makedirs(O+'/icons');os.makedirs(O+'/fonts')
h=open('src/game/index.html').read()
def r(a,b):
    global h;assert h.count(a)==1,(h.count(a),a);h=h.replace(a,b)
r('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js','three.min.js')
faces='';txt=set(h+open('src/game/game.js').read()+open('src/game/levels.js').read()+open('src/app/pwa.js').read()+open('src/app/extra.html').read())|set(map(chr,range(32,127)))
ch=''.join(sorted(c for c in txt if c.isprintable()))
for fam,n,w in[('Mochiy Pop One','mochiy-pop-one',400),('M PLUS Rounded 1c','m-plus-rounded-1c',500)]:
    for part in('latin','japanese'):
        src=f'src/vendor/fonts/{n}-{part}-{w}-normal.woff2';out=f'{O}/fonts/{n}-{part}.woff2'
        cs=ch if part=='japanese' else ''.join(c for c in ch if ord(c)<256)
        subprocess.run(['pyftsubset',src,'--text='+cs,'--flavor=woff2','--output-file='+out],check=True)
        rng='U+0020-00FF' if part=='latin' else 'U+2000-FFEF'
        faces+=f'@font-face{{font-family:"{fam}";font-weight:{w};font-display:swap;src:url(fonts/{n}-{part}.woff2) format("woff2");unicode-range:{rng}}}\n'
    shutil.copy(f'src/vendor/fonts/LICENSE-{n}.txt',f'{O}/fonts/LICENSE-{n}.txt')
h=re.sub(r'<link rel="stylesheet" href="https://fonts[^>]*>',lambda m:'<style>\n'+faces+'</style>',h)
r('  <claude-share id="share"></claude-share>\n','')
r('<title>','''<link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icons/icon-192.png"><link rel="apple-touch-icon" href="icons/icon-180.png">
<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'">
<meta name="theme-color" content="#1f93ee"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="apple-mobile-web-app-title" content="コロコロ天空">
<title>''')
r('<meta name="claude:search"','<meta name="description"')
ex=open('src/app/extra.html').read().split('<!--split-->')
r('    <p class="note" id="note" hidden></p>',ex[0].rstrip()+'\n    <p class="note" id="note" hidden></p>')
r('  <button id="mute">音を消す</button>','  <button id="mute">音を消す</button>\n  <p class="note" id="ver" style="text-align:center;font-size:13px"></p>')
h=h.replace('<script src="game.js"></script>','<script src="game.js"></script>\n<script src="pwa.js"></script>')
r('<script src="three.min.js"',ex[1].strip()+'\n<script src="three.min.js"')
shutil.copy('src/vendor/three.min.js',O);shutil.copy('src/vendor/three-LICENSE.txt',O+'/three-LICENSE.txt')
for f in('levels.js','game.js'):shutil.copy('src/game/'+f,O)
shutil.copy('src/app/pwa.js',O)
from playwright.sync_api import sync_playwright
svg=open('src/app/icon.svg').read()
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page()
    for s,n,pad in[(192,'icon-192',0),(512,'icon-512',0),(180,'icon-180',0),(512,'maskable-512',.09)]:
        pg.set_viewport_size({'width':s,'height':s});k=int(s*pad)
        pg.set_content(f'<body style="margin:0;background:linear-gradient(#1b8fea,#a5e0ff 60%,#ffd23f 60%)"><style>svg{{display:block;width:{s}px;height:{s}px}}</style>{svg}');
        if pad:pg.evaluate("document.querySelector('svg').setAttribute('viewBox','0 0 512 512')")
        pg.screenshot(path=f'{O}/icons/{n}.png')
    b.close()
json.dump({'id':'./','name':'コロコロ天空コース','short_name':'コロコロ天空','description':'スマホを傾けてボールを転がす3Dゲーム','lang':'ja','start_url':'./','scope':'./','display':'standalone','orientation':'portrait','background_color':'#1f93ee','theme_color':'#1f93ee','icons':[{'src':'icons/icon-192.png','sizes':'192x192','type':'image/png'},{'src':'icons/icon-512.png','sizes':'512x512','type':'image/png'},{'src':'icons/maskable-512.png','sizes':'512x512','type':'image/png','purpose':'maskable'}]},open(O+'/manifest.webmanifest','w'),ensure_ascii=False,indent=1)
open(O+'/.nojekyll','w').close()
H=hashlib.sha256(h.encode())
for f in sorted(glob.glob(O+'/**/*',recursive=True)):
    if os.path.isfile(f):H.update(open(f,'rb').read())
V=datetime.date.today().strftime('%Y.%m.%d')+'-'+H.hexdigest()[:5]
r('<script src="pwa.js"></script>',f'<script>window.APP_VERSION="{V}"</script>\n<script src="pwa.js"></script>')
open(O+'/index.html','w').write(h)
files=['./']+[os.path.relpath(f,O) for f in sorted(glob.glob(O+'/**/*',recursive=True)) if os.path.isfile(f) and not f.endswith(('.txt','index.html'))]
open(O+'/sw.js','w').write(open('src/app/sw.js').read().replace('__VERSION__',V).replace('__FILES__',json.dumps(files)))
print(V,files)
