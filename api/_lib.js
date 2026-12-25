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
