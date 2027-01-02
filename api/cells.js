// Shared letters, and each player's position, live in one Redis hash per puzzle room.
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
      // { cells: [letters], by, at }: letters to save, and where this player is. `at` is null when they leave.
      // A bare letter is the older format, still sent by pages that were opened before this one shipped.
      const body = req.body || {}, { at, by } = body, list = body.cells || (body.k ? [body] : []);
      const square = k => /^\d{1,2}_\d{1,2}$/.test(k), player = p => /^[a-z0-9]{1,20}$/.test(p);
      const ok = c => c && square(c.k) && /^[A-Z]?$/.test(c.ch) && player(c.by);
      if (!Array.isArray(list) || list.length > 500 || !list.every(ok)) return res.status(400).json({ error: 'Bad letter' });
      if (at !== undefined && !(player(by) && (at === null || (square(at.k) && (at.d === 0 || at.d === 1)))))
        return res.status(400).json({ error: 'Bad position' });
      const set = list.flatMap(({ k, ch, by }) => [k, JSON.stringify({ ch, by })]);
      if (at) set.push('at_' + by, JSON.stringify({ k: at.k, d: at.d, t: Date.now() }));
      const added = set.length ? await redis('HSET', key, ...set) : 0;
      if (list.length || added) await redis('EXPIRE', key, 60 * 60 * 24 * 30);
      if (at === null) {
        await redis('HDEL', key, 'at_' + by);
        return res.status(200).json({});
      }
    }
    const flat = (await redis('HGETALL', key)) || [];
    const cells = {};
    for (let i = 0; i < flat.length; i += 2) cells[flat[i]] = JSON.parse(flat[i + 1]);
    // Positions go out with their age, so players' clocks don't have to agree.
    for (const k in cells) if (k.startsWith('at_')) cells[k].age = Date.now() - cells[k].t;
    res.status(200).json(cells);
  } catch (e) {
    res.status(502).json({ error: 'Storage error' });
  }
};
