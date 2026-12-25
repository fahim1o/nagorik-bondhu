// Vercel Serverless Function (CommonJS) — Ultra-Fast Multimodal AI Emergency Detector (v17)
async function callGemini(apiKey, model, parts, maxOutputTokens, temperature) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts }],
      generationConfig: {
        temperature,
        maxOutputTokens,
        responseMimeType: 'application/json'
      }
    })
  });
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
}

async function discoverFlashModel(apiKey, tried) {
  try {
    const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`);
    if (!resp.ok) return null;
    const data = await resp.json();
    const list = (data.models || [])
      .filter(m => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
      .map(m => String(m.name || '').replace(/^models\//, ''))
      .filter(name => /gemini/i.test(name) && /flash/i.test(name) && !/tts|image|audio|embedding|live/i.test(name) && !tried.includes(name));
    return list[0] || null;
  } catch (_) {
    return null;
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
Carefully inspect the attached photo (if provided) and the text description.
IMPORTANT VISUAL SEVERITY RULES:
- Open/missing manhole cover, exposed live electric wire, fire, gas leak, collapsed road/bridge -> "Critical" (score 85-98)
- Severely clogged/overflowing drain, waterlogged/flooded street, large garbage dump blocking road/drain, major pothole -> "High" (score 68-84)
- Moderate garbage pile, broken streetlight, minor road damage, bad odor, mosquito breeding -> "Medium" (score 40-65)
- Minor cosmetic issue -> "Low" (score 15-39)
If a photo is provided, base your assessment primarily on what you actually see in the photo, even if the text is generic.

Context: District=${district || 'Dhaka'}, Area=${area || 'Unknown'}, SelectedCategory=${category}, Text="${String(text).slice(0, 900)}"
Return ONLY valid JSON:
{
  "level": "Critical"|"High"|"Medium"|"Low",
  "score": <10-99>,
  "detectedCategory": "road"|"water"|"waste"|"consumer"|"corruption",
  "reasonBn": "<1-2 concise Bangla sentences describing exactly what is visible in the photo/text and why it is urgent>",
  "reasonEn": "<1-2 concise English sentences describing exactly what is visible in the photo/text and why it is urgent>",
  "recommendedDept": "<DNCC/DSCC, WASA (16162), DESCO (16120), Fire Service (16163), Police (999), ACC (106), LGED, DNCRP (16121)>",
  "immediateActionBn": "<1 clear, practical Bangla safety or action tip>",
  "immediateActionEn": "<1 clear, practical English safety or action tip>"
}`;

    const parts = [{ text: prompt }];
    if (imageBase64 && typeof imageBase64 === 'string' && imageBase64.startsWith('data:image/')) {
      const match = imageBase64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (match) parts.push({ inline_data: { mime_type: match[1], data: match[2] } });
    }

    const models = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-flash-latest'];
    const errors = [];

    for (const model of models) {
      const r = await callGemini(apiKey, model, parts, 1200, 0.15);
      if (r.ok) {
        const parsed = r.parsed;
        const allowed = ['Critical', 'High', 'Medium', 'Low'];
        const allowedCats = ['road', 'water', 'waste', 'consumer', 'corruption'];
        return res.status(200).json({
          fallback: false,
          source: 'Gemini AI',
          model: r.model,
          level: allowed.includes(parsed.level) ? parsed.level : 'Medium',
          score: Math.max(10, Math.min(99, parseInt(parsed.score, 10) || 55)),
          detectedCategory: allowedCats.includes(parsed.detectedCategory) ? parsed.detectedCategory : category,
          reasonBn: String(parsed.reasonBn || '').slice(0, 300),
          reasonEn: String(parsed.reasonEn || '').slice(0, 300),
          recommendedDept: String(parsed.recommendedDept || '').slice(0, 80),
          immediateActionBn: String(parsed.immediateActionBn || '').slice(0, 220),
          immediateActionEn: String(parsed.immediateActionEn || '').slice(0, 220)
        });
      }
      errors.push(r.error);
      if (r.status === 401 || r.status === 403) break;
    }

    const discovered = await discoverFlashModel(apiKey, models);
    if (discovered) {
      const r = await callGemini(apiKey, discovered, parts, 1200, 0.15);
      if (r.ok) {
        const parsed = r.parsed;
        const allowed = ['Critical', 'High', 'Medium', 'Low'];
        const allowedCats = ['road', 'water', 'waste', 'consumer', 'corruption'];
        return res.status(200).json({
          fallback: false,
          source: 'Gemini AI',
          model: r.model,
          level: allowed.includes(parsed.level) ? parsed.level : 'Medium',
          score: Math.max(10, Math.min(99, parseInt(parsed.score, 10) || 55)),
          detectedCategory: allowedCats.includes(parsed.detectedCategory) ? parsed.detectedCategory : category,
          reasonBn: String(parsed.reasonBn || '').slice(0, 300),
          reasonEn: String(parsed.reasonEn || '').slice(0, 300),
          recommendedDept: String(parsed.recommendedDept || '').slice(0, 80),
          immediateActionBn: String(parsed.immediateActionBn || '').slice(0, 220),
          immediateActionEn: String(parsed.immediateActionEn || '').slice(0, 220)
        });
      }
      errors.push(r.error);
    }

    return res.status(200).json({ fallback: true, reason: errors.join(' | ') || 'Model unavailable' });
  } catch (err) {
    return res.status(200).json({ fallback: true, reason: err.message || 'Analysis error' });
  }
};
