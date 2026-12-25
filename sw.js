// 手機離線遊玩：第一次連網時把遊戲存進手機，之後沒網路也能開。
// 有網路時會先確認有沒有新版；三秒內連不上，就用手機裡的那份。玩家的紀錄在 localStorage，這裡不會碰到。
const BOX='guiyun-app',PAGE='./',FILES=[PAGE,'manifest.webmanifest','icon-180.png','icon-512.png'];
const url=f=>new URL(f,self.registration.scope).href;
self.addEventListener('install',e=>e.waitUntil(caches.open(BOX).then(c=>c.addAll(FILES.map(f=>new Request(url(f),{cache:'no-cache'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 const q=e.request;if(q.method!=='GET'||!q.url.startsWith(self.registration.scope))return;
 if(/^\/(admin|api)\b/.test(new URL(q.url).pathname))return; // 後台與回報不快取
 const key=q.mode==='navigate'?url(PAGE):q.url.split('?')[0];
 const net=fetch(key,{cache:'no-cache'}).then(async r=>{if(r.ok&&!r.redirected){const c=await caches.open(BOX);await c.put(key,r.clone())}return r});
 e.waitUntil(net.catch(()=>{}));
 e.respondWith((async()=>{
  const old=await caches.match(key);if(!old)return net;
  return Promise.race([net.catch(()=>old),new Promise(r=>setTimeout(()=>r(old),3000))]).then(r=>r.ok?r:old);
 })());
});
