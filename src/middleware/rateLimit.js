// Tiny in-memory limiter (per key, per minute). Use Redis-based limiting if you run multiple servers.
const hits = new Map();

export default function rateLimit({ max = 20, keyFn = (req) => String(req.user?._id || req.ip) } = {}) {
  return (req, res, next) => {
    const key = keyFn(req);
    const now = Date.now();
    const recent = (hits.get(key) || []).filter((t) => now - t < 60_000);
    if (recent.length >= max) return res.status(429).json({ message: 'Too many requests, slow down.' });
    recent.push(now);
    hits.set(key, recent);
    next();
  };
}
