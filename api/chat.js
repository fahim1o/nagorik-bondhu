// Vercel Serverless Function (CommonJS) — Ultra-Fast Bondhu AI & Admin Brief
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
    const mode = body.mode || 'citizen';
    const parts = [];

    if (mode === 'admin_brief') {
      const complaints = Array.isArray(body.complaints) ? body.complaints.slice(0, 20) : [];
      parts.push({
        text: `Operations Chief AI for NagorikBondhu (Bangladesh). Analyze pending complaints and return ONLY JSON:
{"headline":"<1 sentence>","highestRiskZone":"<Area>","priorityDepartment":"<Dept>","criticalCount":<int>,"actionPlan":["<step1>","<step2>","<step3>"]}
Complaints: ${JSON.stringify(complaints)}`
      });
    } else {
      const { message = '', lang = 'bn', imageBase64 = '' } = body;
      if (!String(message).trim() && !imageBase64) return res.status(400).json({ error: 'Provide message or image' });
      parts.push({
        text: `You are "Bondhu AI" for NagorikBondhu (Bangladesh Civic Portal). Reply concisely (1-3 sentences) in ${lang === 'en' ? 'English' : 'Bangla'}.
User: "${String(message).slice(0, 900)}"
Return ONLY valid JSON:
{
  "reply": "<concise helpful reply>",
  "complaintDraft": {
    "detected": <true if civic issue or photo, else false>,
    "district": "<ঢাকা|চট্টগ্রাম|রাজশাহী|খুলনা|সিলেট|বরিশাল|রংপুর|ময়মনসিংহ>",
    "category": "<road|water|waste|consumer|corruption>",
    "area": "<extracted area/road>",
    "description": "<clean 1-2 sentence issue description>"
  },
  "emergency": {
    "detected": <true if photo or urgent hazard, else false>,
    "level": "Critical"|"High"|"Medium"|"Low",
    "score": <10-99>,
    "recommendedDept": "<DNCC/DSCC, WASA, DESCO, Fire Service (16163), Police (999), ACC (106)>",
    "immediateAction": "<1 short safety tip>"
  }
}`
      });
      if (imageBase64 && typeof imageBase64 === 'string' && imageBase64.startsWith('data:image/')) {
        const match = imageBase64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
        if (match) parts.push({ inline_data: { mime_type: match[1], data: match[2] } });
      }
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
          generationConfig: { temperature: 0.2, maxOutputTokens: 360, responseMimeType: 'application/json' }
        })
      });
      if (!response.ok) { lastErr = `${model} (${response.status})`; continue; }
      const data = await response.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
      const parsed = JSON.parse(cleaned);
      return res.status(200).json({ fallback: false, source: 'Gemini AI', model, ...parsed });
    }
    return res.status(200).json({ fallback: true, reason: lastErr || 'Model unavailable' });
  } catch (err) {
    return res.status(200).json({ fallback: true, reason: err.message || 'Chat error' });
  }
};
