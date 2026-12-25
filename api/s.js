// 換手機時，用名字找回雲端存檔。只看名字，不需要密碼
const { redis, ready, skey, cleanN, boss } = require('./_lib');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'POST');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: 0 });
  if (!ready) return res.status(503).json({ ok: 0 });
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = null; } }
  const nm = cleanN(b?.nm);
  if (!nm) return res.status(400).json({ ok: 0 });
  if (boss(nm)) return res.status(200).json({ ok: 1, sv: null });
  try {
    const [s] = await redis(['GET', skey(nm)]);
    if (!s) return res.status(200).json({ ok: 1, sv: null });
    const { by, ...sv } = JSON.parse(s);
    return res.status(200).json({ ok: 1, sv: { ...sv, mine: by === String(b.id || '') } });
  } catch (e) { console.error(e); return res.status(500).json({ ok: 0 }); }
};
