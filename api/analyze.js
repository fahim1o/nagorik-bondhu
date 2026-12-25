// Vercel Serverless Function (CommonJS) — Ultra-Fast Multimodal AI Emergency Detector (v18)
async function callGemini(apiKey, model, parts, maxOutputTokens, temperature, timeoutMs = 7500) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const genConfig = {
    temperature,
    maxOutputTokens,
    responseMimeType: 'application/json'
  };
  // Disable slow thinking on 2.5 models so Vercel responds in ~1-2 seconds!
  if (/2\.5/.test(model)) {
    genConfig.thinkingConfig = { thinkingBudget: 0 };
  }

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: genConfig
      }),
      signal: controller.signal
    });
    clearTimeout(timer);

    if (!response.ok) {
      let msg = '';
      try {
        const errBody = await response.json();
        msg = errBody?.error?.message ? `: ${String(errBody.error.message).slice(0, 80)}` : '';
      } catch (_) {}
      return { ok: false, status: response.status, error: `${model} (${response.status}${msg})` };
    }

    const data = await response.json();
    const rawParts = data?.candidates?.[0]?.content?.parts || [];
    const rawText = rawParts.map(p => p.text || '').join('\n').trim();
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return { ok: false, status: 200, error: `${model} (no JSON)` };
    try {
      return { ok: true, model, parsed: JSON.parse(jsonMatch[0]) };
    } catch (_) {
      return { ok: false, status: 200, error: `${model} (bad JSON)` };
    }
  } catch (err) {
    clearTimeout(timer);
    return { ok: false, status: 408, error: `${model} (${err.name === 'AbortError' ? 'timeout' : err.message})` };
  }
}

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

    const prompt = `You are the Emergency & Civic Issue Triage AI for NagorikBondhu (Bangladesh Civic Portal).
Carefully inspect the attached photo (if provided) and text.
VISUAL & TEXT SEVERITY RULES:
- Open/missing manhole, live electric wire, fire, gas leak, collapsed road/bridge -> "Critical" (score 85-98)
- Clogged/overflowing drain, waterlogged/flooded street, large garbage pile blocking road/drain, major pothole -> "High" (score 68-84)
- Moderate garbage/waste, mosquito breeding, broken streetlight, minor road damage -> "Medium" (score 42-65)
- Minor cosmetic issue -> "Low" (score 15-39)
If a photo is provided, prioritize what is ACTUALLY visible in the photo even if the text is empty or short.

Context: District=${district || 'Dhaka'}, Area=${area || 'Unknown'}, Category=${category}, Text="${String(text).slice(0, 800)}"
Return ONLY valid JSON:
{
  "level": "Critical"|"High"|"Medium"|"Low",
  "score": <10-99>,
  "detectedCategory": "road"|"water"|"waste"|"consumer"|"corruption",
  "reasonBn": "<1-2 concise Bangla sentences describing what is seen in the photo/text and why it is urgent>",
  "reasonEn": "<1-2 concise English sentences describing what is seen in the photo/text and why it is urgent>",
  "recommendedDept": "<DNCC/DSCC, WASA (16162), DESCO (16120), Fire Service (16163), Police (999), ACC (106), LGED, DNCRP (16121)>",
  "immediateActionBn": "<1 short practical Bangla safety/action tip>",
  "immediateActionEn": "<1 short practical English safety/action tip>"
}`;

    const parts = [{ text: prompt }];
    if (imageBase64 && typeof imageBase64 === 'string' && imageBase64.startsWith('data:image/')) {
      const match = imageBase64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (match) parts.push({ inline_data: { mime_type: match[1], data: match[2] } });
    }

    const models = ['gemini-2.5-flash', 'gemini-2.5-flash-lite'];
    const errors = [];

    for (const model of models) {
      const r = await callGemini(apiKey, model, parts, 500, 0.15, 7500);
      if (r.ok) {
        const parsed = r.parsed;
        const allowed = ['Critical', 'High', 'Medium', 'Low'];
        const allowedCats = ['road', 'water', 'waste', 'consumer', 'corruption'];
        return res.status(200).json({
          fallback: false,
          source: 'Gemini AI',
          model: r.model,
          level: allowed.includes(parsed.level) ? parsed.level : 'Medium',
          score: Math.max(10, Math.min(99, parseInt(parsed.score, 10) || 60)),
          detectedCategory: allowedCats.includes(parsed.detectedCategory) ? parsed.detectedCategory : category,
          reasonBn: String(parsed.reasonBn || '').slice(0, 300),
          reasonEn: String(parsed.reasonEn || '').slice(0, 300),
          recommendedDept: String(parsed.recommendedDept || '').slice(0, 80),
          immediateActionBn: String(parsed.immediateActionBn || '').slice(0, 220),
          immediateActionEn: String(parsed.immediateActionEn || '').slice(0, 220)
        });
      }
      errors.push(r.error);
      if (r.status === 401 || r.status === 403 || r.status === 429) break;
    }

    return res.status(200).json({ fallback: true, reason: errors.join(' | ') || 'Model unavailable' });
  } catch (err) {
    return res.status(200).json({ fallback: true, reason: err.message || 'Analysis error' });
  }
};
