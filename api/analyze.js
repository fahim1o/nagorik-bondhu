// Vercel Serverless Function (CommonJS) — Ultra-Fast Multimodal AI Emergency Detector
module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return res.status(200).json({ fallback: true, reason: 'GEMINI_API_KEY missing' });

  try {
    let body = req.body || {};
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (_) { body = {}; }
    }
    const { text = '', category = 'road', district = '', area = '', imageBase64 = '' } = body;
    if (!String(text).trim() && !imageBase64) return res.status(400).json({ error: 'Provide text or image' });

    const prompt = `Emergency triage AI for NagorikBondhu (Bangladesh Civic Portal).
Inspect the photo (if provided) and text.
Context: District=${district || 'Dhaka'}, Area=${area || 'Unknown'}, Category=${category}, Text="${String(text).slice(0, 900)}"
Return ONLY valid JSON:
{
  "level": "Critical"|"High"|"Medium"|"Low",
  "score": <10-99>,
  "reasonBn": "<1 concise Bangla sentence describing urgency & photo>",
  "reasonEn": "<1 concise English sentence describing urgency & photo>",
  "recommendedDept": "<DNCC/DSCC, WASA, DESCO, Fire Service (16163), Police (999), ACC (106), LGED>",
  "immediateActionBn": "<1 short Bangla safety tip>",
  "immediateActionEn": "<1 short English safety tip>"
}`;

    const parts = [{ text: prompt }];
    if (imageBase64 && typeof imageBase64 === 'string' && imageBase64.startsWith('data:image/')) {
      const match = imageBase64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (match) parts.push({ inline_data: { mime_type: match[1], data: match[2] } });
    }

    const models = ['gemini-2.5-flash-lite', 'gemini-2.5-flash'];
    let lastErr = '';

    for (const model of models) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { temperature: 0.15, maxOutputTokens: 320, responseMimeType: 'application/json' }
        })
      });
      if (!response.ok) { lastErr = `${model} (${response.status})`; continue; }
      const data = await response.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
      const parsed = JSON.parse(cleaned);
      const allowed = ['Critical', 'High', 'Medium', 'Low'];
      return res.status(200).json({
        fallback: false,
        source: 'Gemini AI',
        model,
        level: allowed.includes(parsed.level) ? parsed.level : 'Medium',
        score: Math.max(10, Math.min(99, parseInt(parsed.score, 10) || 50)),
        reasonBn: String(parsed.reasonBn || '').slice(0, 260),
        reasonEn: String(parsed.reasonEn || '').slice(0, 260),
        recommendedDept: String(parsed.recommendedDept || '').slice(0, 80),
        immediateActionBn: String(parsed.immediateActionBn || '').slice(0, 180),
        immediateActionEn: String(parsed.immediateActionEn || '').slice(0, 180)
      });
    }
    return res.status(200).json({ fallback: true, reason: lastErr || 'Model unavailable' });
  } catch (err) {
    return res.status(200).json({ fallback: true, reason: err.message || 'Analysis error' });
  }
};
