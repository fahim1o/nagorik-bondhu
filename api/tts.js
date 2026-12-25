// Vercel Serverless Function (CommonJS) — Natural Bangla & English TTS Audio Proxy
// Guarantees crystal-clear Bangla voice on Windows/Chrome even without local Bangla OS voices.

module.exports = async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const q = String((req.query && req.query.q) || (req.body && req.body.q) || '').trim().slice(0, 200);
    const tl = String((req.query && req.query.tl) || (req.body && req.body.tl) || 'bn').slice(0, 5);
    if (!q) return res.status(400).json({ error: 'Missing text' });

    const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${encodeURIComponent(tl)}&client=tw-ob&q=${encodeURIComponent(q)}`;
    const upstream = await fetch(ttsUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://translate.google.com/'
      }
    });

    if (!upstream.ok) {
      return res.status(502).json({ error: 'TTS upstream failed' });
    }

    const arrayBuf = await upstream.arrayBuffer();
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.status(200).send(Buffer.from(arrayBuf));
  } catch (err) {
    return res.status(500).json({ error: err.message || 'TTS error' });
  }
};
