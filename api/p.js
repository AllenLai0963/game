// 遊戲把名字與進度送到這裡
const { redis, ready, LAST, cleanN, skey, merge, boss, oldCuts } = require('./_lib');
const int = (v, max) => { v = Math.floor(Number(v)); return v > 0 ? Math.min(v, max) : 0; };
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  // 遊戲放在 GitHub 的網頁上，所以允許別的網站送過來。這裡只收，不會回傳別人的資料；拿回存檔在 s.js
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'POST');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: 0, ready });
  if (!ready) return res.status(503).json({ ok: 0 });
  let d = req.body;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch { d = null; } }
  const id = String(d?.id || ''), nm = cleanN(d?.nm);
  if (!/^[a-z0-9]{8,24}$/.test(id) || !nm) return res.status(400).json({ ok: 0 });
  if (boss(nm)) return res.status(200).json({ ok: 1, win: [] });
  const key = id + '|' + nm, now = Date.now(), st = int(d.st, LAST), t = int(d.t, 1e8), coin = int(d.coin, 100), map = int(d.map, 100);
  try {
    const [ok] = await redis(['GET', 'gy:cutok']);
    if (!ok) await oldCuts();
    const [cut, old, count, since0, cloud, ...won] = await redis(['HGET', 'gy:cut', nm.toLowerCase()], ['HGET', 'gy:p', key], ['HLEN', 'gy:p'], ['GET', 'gy:since'], ['GET', skey(nm)], ['GET', 'gy:win:map'], ['GET', 'gy:win:coin'], ['GET', 'gy:win:clear']);
    // 後台刪過這個名字：手機裡留著的舊破關存檔不再收，等他重新破關
    if (cut && st >= LAST && !(Number(d.doneAt) > Number(cut))) return res.status(200).json({ ok: 1, win: [] });
    const since = Math.max(Number(since0 || 0), Number(cut || 0));
    if (!old && count >= 3000) return res.status(429).json({ ok: 0 });
    const r = old ? JSON.parse(old) : { nm, st: -1, q: '', t: 0, coin: 0, map: 0, fin: 0, at: 0 };
    // 只往前記：重玩前面的關卡，不會讓進度倒退
    if (st > r.st) { r.st = st; r.q = String(d.q || '').replace(/[^\p{L}\p{N}·]/gu, '').slice(0, 12); r.t = t; r.at = now; }
    r.coin = Math.max(r.coin, coin); r.map = Math.max(r.map, map); r.seen = now;
    if (st >= LAST && !r.fin) r.fin = now;
    // 彩蛋：破完全部關卡、地圖 100%、寶箱 100 個，各只有第一個人。後台重置之前就達成的不算
    const me = JSON.stringify({ key, nm, at: now }), cmds = [['HSET', 'gy:p', key, JSON.stringify(r)]];
    const sv = d.sv && merge(cloud && JSON.parse(cloud), d.sv, id, nm);
    if (sv) cmds.push(['SET', skey(nm), JSON.stringify(sv)]);
    ['map', 'coin', 'clear'].forEach((k, i) => { if (won[i] && boss(JSON.parse(won[i]).nm)) cmds.push(['DEL', 'gy:win:' + k]); });
    if (map >= 100 && Number(d.mapAt) > since) cmds.push(['SET', 'gy:win:map', me, 'NX']);
    if (coin >= 100 && Number(d.coinAt) > since) cmds.push(['SET', 'gy:win:coin', me, 'NX']);
    if (st >= LAST && Number(d.doneAt) > since) cmds.push(['SET', 'gy:win:clear', me, 'NX']);
    await redis(...cmds);
    const w = await redis(['GET', 'gy:win:map'], ['GET', 'gy:win:coin'], ['GET', 'gy:win:clear']);
    return res.status(200).json({ ok: 1, win: ['map', 'coin', 'clear'].filter((_, i) => w[i] && JSON.parse(w[i]).nm.toLowerCase() === nm.toLowerCase()) });
  } catch (e) { console.error(e); return res.status(500).json({ ok: 0 }); }
};
