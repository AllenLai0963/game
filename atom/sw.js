// 手機離線遊玩：第一次連網時把遊戲存進手機，之後沒網路也能開。
// 有網路時會先確認有沒有新版；三秒內下載不完，就先用手機裡的那份，等下載好再通知網頁換上新版。玩家的紀錄在 localStorage，這裡不會碰到。
const BOX='atom-app',PAGE='./',FILES=[PAGE,'manifest.webmanifest','icon-180.png','icon-512.png'];
const url=f=>new URL(f,self.registration.scope).href;
self.addEventListener('install',e=>e.waitUntil(caches.open(BOX).then(c=>c.addAll(FILES.map(f=>new Request(url(f),{cache:'no-cache'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
 const q=e.request;if(q.method!=='GET'||!q.url.startsWith(self.registration.scope))return;
 const key=q.mode==='navigate'?url(PAGE):q.url.split('?')[0];
 // 配樂與片頭素材：檔名帶內容代碼，存過就直接用；換新版時把舊檔刪掉
 if(key.includes('/media/')){e.respondWith((async()=>{const c=await caches.open(BOX),hit=await c.match(key);if(hit)return hit;const r=await fetch(key);if(r.status===200){await c.put(key,r.clone());const base=key.replace(/\.[0-9a-f]{8}\./,'.');for(const k of await c.keys())if(k.url!==key&&k.url.includes('/media/')&&k.url.replace(/\.[0-9a-f]{8}\./,'.')===base)await c.delete(k)}return r})());return}
 let late=0;const tag=x=>x&&(x.headers.get('etag')||x.headers.get('last-modified'));
 const net=fetch(key,{cache:'no-cache'}).then(async r=>{if(r.ok&&!r.redirected){const c=await caches.open(BOX),was=tag(await c.match(key));await c.put(key,r.clone());if(late&&was&&was!==tag(r))for(const w of await self.clients.matchAll({type:'window',includeUncontrolled:true}))w.postMessage('new')}return r});
 e.waitUntil(net.catch(()=>{}));
 e.respondWith((async()=>{
  const old=await caches.match(key);if(!old)return net;
  return Promise.race([net.catch(()=>old),new Promise(r=>setTimeout(()=>{late=q.mode==='navigate';r(old)},3000))]).then(r=>r.ok?r:old);
 })());
});
