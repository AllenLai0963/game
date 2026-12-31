// 遊戲首頁的離線快取。只管首頁自己；每個遊戲在自己的資料夾裡有各自的 sw.js，這裡完全不插手。
// 以前《歸雲劍影錄》放在這個位置，舊版快取只清掉首頁那一筆；玩家的紀錄在 localStorage，不會碰到。
const BOX='game-home-11',FILES=['./','manifest.webmanifest','icon-180.png','icon-512.png','img/wuxia.webp','img/wuxia-title.webp','img/shixing.webp','img/shixing-tall.webp','img/shixing-title.webp','img/guitar.webp','img/guitar-tall.webp','img/wheatkeep.webp','img/wheatkeep-tall.webp','img/moxing.webp','img/moxing-tall.webp','img/moxing-title.webp','img/gomoku.webp','img/gomoku-tall.webp','img/atom.webp','img/atom-tall.webp','img/atom-title.webp'];
const url=f=>new URL(f,self.registration.scope).href,MINE=new Set(FILES.map(url));
self.addEventListener('install',e=>e.waitUntil(caches.open(BOX).then(c=>c.addAll(FILES.map(f=>new Request(url(f),{cache:'no-cache'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith('game-home-')&&k!==BOX)await caches.delete(k);
 if(await caches.has('guiyun-app')){const c=await caches.open('guiyun-app');for(const f of['./','manifest.webmanifest','icon-180.png','icon-512.png'])await c.delete(url(f))}
 await self.clients.claim();
})()));
self.addEventListener('message',e=>{if(e.data==='who')e.source?.postMessage(BOX)});
self.addEventListener('fetch',e=>{
 const q=e.request;if(q.method!=='GET')return;
 let key=q.url.split(/[?#]/)[0];if(key===url('index.html'))key=url('./');
 if(!MINE.has(key))return;
 e.respondWith((async()=>{
  const c=await caches.open(BOX),old=await c.match(key),net=fetch(key,{cache:'no-cache'}).then(async r=>{if(r.ok)await c.put(key,r.clone());return r});
  if(!old)return net;
  e.waitUntil(net.catch(()=>{}));
  return Promise.race([net.catch(()=>old),new Promise(r=>setTimeout(()=>r(old),2500))]).then(r=>r.ok?r:old);
 })());
});
