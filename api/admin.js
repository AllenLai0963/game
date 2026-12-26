// 後台：網頁本身沒有任何資料，要有密碼才讀得到名單。密碼放在網址的 # 後面，不會送進連線紀錄
const { redis, ready, allowed, boss, cleanN, skey, WINS, oldCuts } = require('./_lib');
const data = async () => {
  const [ok] = await redis(['GET', 'gy:cutok']);
  if (!ok) await oldCuts();
  const [all, map, coin, clear] = await redis(['HVALS', 'gy:p'], ['GET', 'gy:win:map'], ['GET', 'gy:win:coin'], ['GET', 'gy:win:clear']);
  const w = s => { if (!s) return null; const { nm, at } = JSON.parse(s); return boss(nm) ? null : { nm, at }; };
  // 同一個名字換手機玩，併成一筆
  const by = {};
  for (const s of all) {
    const p = JSON.parse(s), k = p.nm.toLowerCase(), o = by[k];
    if (boss(k)) continue;
    if (!o) { by[k] = p; continue; }
    const far = p.st > o.st ? p : o;
    by[k] = { ...far, coin: Math.max(o.coin, p.coin), map: Math.max(o.map, p.map), seen: Math.max(o.seen, p.seen), fin: o.fin && p.fin ? Math.min(o.fin, p.fin) : o.fin || p.fin };
  }
  return { now: Date.now(), map: w(map), coin: w(coin), clear: w(clear), list: Object.values(by) };
};
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Robots-Tag', 'noindex'); res.setHeader('Referrer-Policy', 'no-referrer');
  if (req.method === 'GET') { res.setHeader('Content-Type', 'text/html; charset=utf-8'); return res.status(200).send(PAGE); }
  const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  if (!allowed(b.k)) return res.status(404).json({ error: '密碼不對' });
  if (!ready) return res.status(503).json({ error: '還沒接上資料庫。請到 Vercel 的 Storage 加上 Upstash for Redis，再重新部署一次。' });
  try {
    if (b.do === 'reset') {
      // 舊名單留一份備份 30 天，按錯還救得回來
      const bak = 'gy:bak:' + Date.now(), [n] = await redis(['HLEN', 'gy:p']);
      if (n) await redis(['RENAME', 'gy:p', bak], ['EXPIRE', bak, 2592000]);
      await redis(['DEL', 'gy:win:map', 'gy:win:coin', 'gy:win:clear'], ['SET', 'gy:since', String(Date.now())]);
    }
    if (b.do === 'del') {
      // 刪掉一個玩家：名單、雲端存檔，還有他佔的第一名。同樣留一份備份 30 天
      const nm = cleanN(b.nm).toLowerCase(), key = 'gy:gone:' + Date.now();
      if (!nm) return res.status(400).json({ error: '沒有這個名字' });
      const wins = WINS, [all, sv, ...w] = await redis(['HKEYS', 'gy:p'], ['GET', skey(nm)], ...wins.map(k => ['GET', k]));
      const rows = all.filter(k => k.slice(k.indexOf('|') + 1).toLowerCase() === nm), gone = rows.length ? await redis(...rows.map(k => ['HGET', 'gy:p', k])) : [];
      await redis(['SET', key, JSON.stringify({ nm, gone, sv, w })], ['EXPIRE', key, 2592000], ['HSET', 'gy:cut', nm, String(Date.now())], ['DEL', skey(nm)], ...rows.map(k => ['HDEL', 'gy:p', k]), ...wins.filter((k, i) => w[i] && JSON.parse(w[i]).nm.toLowerCase() === nm).map(k => ['DEL', k]));
    }
    return res.status(200).json(await data());
  } catch (e) { console.error(e); return res.status(500).json({ error: '資料庫沒有回應，請稍後再試。' }); }
};
const PAGE = `<!DOCTYPE html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>歸雲劍影錄 後台</title><style>
:root{--bg:#eef0e8;--ink:#1b2a29;--dim:#586864;--line:#cdd3c6;--red:#9d3522;--green:#24705f}
@media(prefers-color-scheme:dark){:root{--bg:#101b1b;--ink:#eee8d8;--dim:#a3b3ae;--line:#2f4341;--red:#ec8a73;--green:#7accb5}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.5 "Noto Serif TC","Songti TC",serif;-webkit-text-size-adjust:100%}main{max-width:760px;margin:auto;padding:22px 16px 48px}
h1{font-size:25px;margin:0}#upd{margin:0 0 16px;color:var(--dim);font-size:14px}#egg{margin:0 0 20px;padding:0;list-style:none}#egg b{font-weight:700}
table{width:100%;border-collapse:collapse}th{font-size:14px;font-weight:400;color:var(--dim);text-align:left}th,td{padding:10px 8px 10px 0;border-bottom:1px solid var(--line);vertical-align:top}
.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}td:first-child{font-weight:700;overflow-wrap:anywhere}small{display:block;font-size:13px;line-height:1.4;color:var(--dim);font-weight:400}.ok{color:var(--green);font-weight:700}
footer{margin-top:26px;display:flex;flex-wrap:wrap;gap:10px;align-items:center}button{font:inherit;color:inherit;background:none;border:1px solid currentColor;min-height:44px;padding:0 16px;cursor:pointer}button:disabled{opacity:.5}#rs,.del{color:var(--red)}.del{border:0;min-height:44px;padding:0 0 0 6px;font-size:15px;white-space:nowrap}#msg{color:var(--dim);font-size:14px}
</style></head><body><main><h1>歸雲劍影錄　後台</h1><p id="upd" role="status">讀取中…</p><ul id="egg"></ul>
<table><thead><tr><th>名字</th><th>進度</th><th class="n">地圖</th><th class="n">寶箱</th><th></th></tr></thead><tbody id="list"></tbody></table>
<footer><button id="rl">重新整理</button><button id="rs">重置統計</button><span id="msg" role="status"></span></footer></main><script>
const S=[0,5,12,17,23,27,32,36,40,46],N='一二三四五六七八九十',$=q=>document.querySelector(q);let K=new URLSearchParams(location.hash.slice(1)).get('k'),arm=0;
try{if(K)localStorage.setItem('gy-admin',K);else K=localStorage.getItem('gy-admin')}catch{}
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const when=t=>new Date(t).toLocaleString('zh-TW',{timeZone:'Asia/Taipei',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
const ago=(n,t)=>{const m=Math.floor((n-t)/60000);return m<3?'剛剛在線上':m<60?m+' 分鐘前':m<1440?Math.floor(m/60)+' 小時前':Math.floor(m/1440)+' 天前'};
// 先破關的排前面；還沒破關的，走得遠的在前，一樣遠就看誰先到
function draw(d){const L=d.list.sort((a,b)=>(b.fin?1:0)-(a.fin?1:0)||(a.fin?a.fin-b.fin:b.st-a.st||a.at-b.at));
 $('#egg').replaceChildren(...[['破關第一名',d.clear],['地圖 100% 第一名',d.map],['寶箱 100 個第一名',d.coin]].map(([t,w])=>{const e=el('li','',t+'：');e.append(el('b','',w?w.nm:'還沒有人'));if(w)e.append('（'+when(w.at)+'）');return e}));
 $('#list').replaceChildren(...L.map(p=>{const r=el('tr'),a=el('td','',p.nm),b=el('td',p.fin?'ok':'');let c=9;while(c&&p.st<S[c])c--;a.append(el('small','',ago(d.now,p.seen)));b.append(p.fin?'已破關':'第'+N[c]+'關',el('small','',p.fin?when(p.fin):p.q));r.append(a,b,el('td','n',p.map+'%'),el('td','n',p.coin+'/100'),delBtn(p.nm));return r}));
 if(!L.length){const r=el('tr'),c=el('td','','還沒有玩家。有人取名開始玩，就會出現在這裡。');c.colSpan=5;c.style.fontWeight=400;r.append(c);$('#list').append(r)}
 $('#upd').textContent=L.length+' 位玩家，'+L.filter(p=>p.fin).length+' 位破關。更新於 '+when(d.now)}
// 刪除要按兩次。刪掉名單、雲端存檔和他佔的第一名
let da=0;function delBtn(nm){const c=el('td','n'),b=el('button','del','刪除');b.setAttribute('aria-label','刪除 '+nm);c.append(b);b.onclick=async()=>{if(!b.on){clearTimeout(da);document.querySelectorAll('.del').forEach(x=>{x.on=0;x.textContent='刪除'});b.on=1;b.textContent='確定？';$('#msg').textContent='會刪掉「'+nm+'」的成績、雲端存檔和第一名。';da=setTimeout(()=>{da=0;b.on=0;b.textContent='刪除';$('#msg').textContent=''},6000);return}clearTimeout(da);da=0;b.disabled=true;$('#msg').textContent=await call('del',nm)?'已刪除「'+nm+'」。':''};return c}
async function call(act,nm){try{const r=await fetch('/api/admin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({k:K,do:act,nm})}),d=await r.json();if(!r.ok)throw Error(d.error);draw(d);return 1}catch(e){$('#upd').textContent='讀不到資料：'+(e.message||'請稍後再試')}}
$('#rl').onclick=()=>{$('#upd').textContent='讀取中…';call()};
$('#rs').onclick=async()=>{const b=$('#rs'),m=$('#msg');if(!arm){arm=setTimeout(()=>{arm=0;b.textContent='重置統計';m.textContent=''},6000);b.textContent='確定清空？再按一次';m.textContent='名單和三個第一名都會清掉。玩家自己的存檔不受影響。';return}clearTimeout(arm);arm=0;b.disabled=true;m.textContent='';if(await call('reset'))m.textContent='已重置。';b.disabled=false;b.textContent='重置統計'};
call();setInterval(()=>{if(!document.hidden&&!arm&&!da)call()},60000);
</script></body></html>`;
