// 版ごとにすべてのファイルを端末に保存し、オフラインでもそこから開く
const V='2026.12.23-41523',C='korokoro-'+V,F=["./", "fonts/m-plus-rounded-1c-japanese.woff2", "fonts/m-plus-rounded-1c-latin.woff2", "fonts/mochiy-pop-one-japanese.woff2", "fonts/mochiy-pop-one-latin.woff2", "game.js", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "levels.js", "manifest.webmanifest", "pwa.js", "three.min.js"];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('korokoro-')&&n!==C).map(n=>caches.delete(n))))));
self.addEventListener('message',e=>{if(e.data==='update')self.skipWaiting()});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith(caches.open(C).then(async c=>(await c.match(e.request.mode==='navigate'?'./':e.request,{ignoreSearch:true}))||fetch(e.request)))});
