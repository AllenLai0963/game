// 共用：資料庫（Vercel 上接的 Upstash Redis）與後台密碼
const { createHash, timingSafeEqual } = require('crypto');
// 後台密碼的雜湊。原本的密碼只有 Allen 有，不放在程式裡
const KEY_HASH = 'dfa18bb3966ca436abd160f50d60b4a3930f5102a24812a807ff74a5f70c75c0';
const env = end => { const k = Object.keys(process.env).find(k => k.endsWith(end)); return k && process.env[k]; };
const URL_ = env('KV_REST_API_URL') || env('UPSTASH_REDIS_REST_URL'), TOKEN = env('KV_REST_API_TOKEN') || env('UPSTASH_REDIS_REST_TOKEN');
exports.ready = !!(URL_ && TOKEN);
// 一次送出多個指令，回傳各自的結果
exports.redis = async (...cmds) => {
  const r = await fetch(URL_ + '/pipeline', { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN }, body: JSON.stringify(cmds) });
  if (!r.ok) throw new Error('資料庫沒有回應');
  return (await r.json()).map(x => { if (x.error) throw new Error(x.error); return x.result; });
};
exports.allowed = k => timingSafeEqual(createHash('sha256').update(String(k || '')).digest(), Buffer.from(KEY_HASH, 'hex'));
exports.LAST = 52; // 進度 52 = 破關
// 名字：與遊戲同一套規則，只留文字和數字，最多八個字
exports.cleanN = v => [...String(v ?? '').normalize('NFC').replace(/[^\p{L}\p{N}·]/gu, '')].slice(0, 8).join('');
// 管理者的名字：不記成績，也不佔第一名
exports.boss = nm => String(nm || '').toLowerCase() === 'allen';
exports.skey = nm => 'gy:s:' + nm.toLowerCase();
// 後台刪掉的名字，記下刪除的時間：在那之前達成的都不再算數，要重新破關才算
const WINS = ['gy:win:map', 'gy:win:coin', 'gy:win:clear'];
exports.WINS = WINS;
// 只跑一次：把這個功能上線前刪掉的名字補記進去，也清掉手機又自動傳回來的舊破關紀錄
exports.oldCuts = async () => {
  const [ks] = await exports.redis(['KEYS', 'gy:gone:*']), cmds = [];
  ks.sort();
  if (ks.length) {
    const [bak, all, ...w] = await exports.redis(['MGET', ...ks], ['HGETALL', 'gy:p'], ...WINS.map(k => ['GET', k]));
    for (let i = 0; i < ks.length; i++) {
      if (!bak[i]) continue;
      const { nm, gone } = JSON.parse(bak[i]), at = ks[i].slice(8), g = gone.filter(Boolean).map(x => JSON.parse(x));
      cmds.push(['HSET', 'gy:cut', nm, at]);
      const had = [g.some(p => p.map >= 100), g.some(p => p.coin >= 100), g.some(p => p.fin)];
      WINS.forEach((k, j) => { if (had[j] && w[j] && JSON.parse(w[j]).nm.toLowerCase() === nm) cmds.push(['DEL', k]); });
      if (had[2]) for (let j = 0; j < all.length; j += 2) if (all[j].slice(all[j].indexOf('|') + 1).toLowerCase() === nm && JSON.parse(all[j + 1]).fin) cmds.push(['HDEL', 'gy:p', all[j]], ['DEL', exports.skey(nm)]);
    }
  }
  await exports.redis(...cmds, ['SET', 'gy:cutok', '1']);
};
// 存檔會在別人的手機上打開，所以只收數字和單純的文字，其他一律丟掉
const pure = (v, deep) => {
  if (v === null || typeof v === 'boolean') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v === 'string') return v.replace(/[^\p{L}\p{N}·_ -]/gu, '').slice(0, 20);
  if (deep > 5 || typeof v !== 'object') return null;
  if (Array.isArray(v)) return v.slice(0, 200).map(x => pure(x, deep + 1));
  return Object.fromEntries(Object.entries(v).filter(([k]) => /^[a-zA-Z]\w{0,19}$/.test(k) && k !== 'constructor' && k !== 'prototype').slice(0, 80).map(([k, x]) => [k, pure(x, deep + 1)]));
};
const ints = (a, max) => Array.isArray(a) ? a.slice(0, 5000).filter(v => Number.isInteger(v) && v >= 0 && v < max) : [];
const first = (a, b) => a && b ? Math.min(a, b) : a || b || 0, time = v => Number(v) > 0 ? Math.floor(Number(v)) : 0;
// 把新存檔併進雲端那份：進度留走得最遠的，地圖和寶箱累加
exports.merge = (old, sv, id, nm) => {
  const d = pure(sv?.d, 0), a = sv?.a || {}, G = d?.G;
  if (!G || typeof G !== 'object' || !Number.isInteger(G.stage) || G.stage < 0 || G.stage > 52 || !Array.isArray(d.pos) || !Array.isArray(d.cp) || JSON.stringify(d).length > 30000) return null;
  const o = old || { nm, st: -1, t: 0, a: {} }, oa = o.a, t = Number(G.time) || 0, all = (x, y, max) => [...new Set([...(x || []), ...ints(y, max)])];
  const r = { ...o, seen: Date.now(), a: { fog: all(oa.fog, a.fog, 4356), cn: all(oa.cn, a.cn, 100), fx: oa.fx || a.fx ? 1 : 0, map: first(oa.map, time(a.map)), coin: first(oa.coin, time(a.coin)), done: first(oa.done, time(a.done)), won: ['map', 'coin', 'clear'].filter(k => oa.won?.includes(k) || Array.isArray(a.won) && a.won.includes(k)) } };
  if (G.stage > o.st || G.stage === o.st && t >= o.t) { G.fog = []; G.nm = o.nm; Object.assign(r, { st: G.stage, t, d, by: id, at: r.seen }); }
  return r;
};
