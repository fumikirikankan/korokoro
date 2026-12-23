// アプリ化のための部品: オフライン保存・自動更新・ホーム画面への追加・画面の点灯維持
{
const G=window.__g,q=i=>document.getElementById(i),standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
q('ver').textContent='バージョン '+window.APP_VERSION;
// ---- 自動更新: 新しい版が届いたら、遊んでいないとき（メニュー）に切り替える ----
let ready=false,done=false;
if('serviceWorker' in navigator){
  const had=!!navigator.serviceWorker.controller;let reg=null;
  const take=w=>{ready=w};
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>{reg=r;if(r.waiting&&had)take(r.waiting);
    r.addEventListener('updatefound',()=>{const w=r.installing;w&&w.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)take(w)})})}).catch(()=>{});
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&!done){done=true;location.reload()}});
  setInterval(()=>{if(ready&&G.state==='menu'){const w=ready;ready=false;w.postMessage('update')}},1000);
  const look=()=>{if(!document.hidden&&navigator.onLine)reg?.update().catch(()=>{})};
  document.addEventListener('visibilitychange',look);setInterval(look,30*60*1000);
}
// ---- ホーム画面への追加 ----
const b=q('install'),ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);let ev=null;
b.hidden=standalone; // アイコンから開いたとき以外は必ず出す
// LINEなど、ほかのアプリの中の画面で開いているか
const inapp=/; wv\)|Line\/|FBA[NV]|Instagram/.test(navigator.userAgent)||(ios&&!/Safari\//.test(navigator.userAgent));
addEventListener('beforeinstallprompt',e=>{e.preventDefault();ev=e});
addEventListener('appinstalled',()=>{b.hidden=true;q('howto').hidden=true});
b.onclick=async()=>{if(ev){const e=ev;ev=null;e.prompt();await e.userChoice.catch(()=>{});return}q('hin').hidden=!inapp;q('hios').hidden=!ios;q('hand').hidden=ios;q('howto').hidden=false};
q('howclose').onclick=()=>q('howto').hidden=true;
// ---- 傾けて遊ぶ間、画面が消えないようにする ----
let lock=null;const keep=async()=>{if(document.hidden||(lock&&!lock.released)||!navigator.wakeLock)return;try{lock=await navigator.wakeLock.request('screen')}catch(e){}};
addEventListener('pointerup',keep);document.addEventListener('visibilitychange',()=>{if(lock)keep()});
}
