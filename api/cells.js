// Shared letters live in one Redis hash per puzzle room.
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return res.status(500).json({ error: 'Redis is not connected' });
  const redis = async (...cmd) => {
    const r = await fetch(url, { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: JSON.stringify(cmd) });
    const j = await r.json();
    if (!r.ok || j.error) throw new Error(j.error || r.status);
    return j.result;
  };
  const room = String(req.query.room || '');
  if (!/^[a-z0-9]{8,20}$/.test(room)) return res.status(400).json({ error: 'Bad room' });
  const key = 'xword:' + room;
  try {
    if (req.method === 'POST') {
      // One letter, or a list of them when a word or puzzle is revealed or cleared.
      const list = Array.isArray(req.body) ? req.body : [req.body || {}];
      const ok = c => c && /^\d{1,2}_\d{1,2}$/.test(c.k) && /^[A-Z]?$/.test(c.ch) && /^[a-z0-9]{1,20}$/.test(c.by);
      if (!list.length || list.length > 500 || !list.every(ok)) return res.status(400).json({ error: 'Bad letter' });
      await redis('HSET', key, ...list.flatMap(({ k, ch, by }) => [k, JSON.stringify({ ch, by })]));
      await redis('EXPIRE', key, 60 * 60 * 24 * 30);
      return res.status(200).json({ ok: true });
    }
    const flat = (await redis('HGETALL', key)) || [];
    const cells = {};
    for (let i = 0; i < flat.length; i += 2) cells[flat[i]] = JSON.parse(flat[i + 1]);
    res.status(200).json(cells);
  } catch (e) {
    res.status(502).json({ error: 'Storage error' });
  }
};
