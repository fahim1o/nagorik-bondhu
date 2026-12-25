// Vercel Serverless Function (CommonJS)
// Bondhu AI: Citizen Chatbot (Auto-Fill + Photo Emergency + Govt Guide) & Admin AI Executive Brief

async function getActiveFlashModels(apiKey) {
  let models = ['gemini-2.5-flash', 'gemini-2.5-flash-lite'];
  try {
    const listResp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`);
    if (listResp.ok) {
      const listData = await listResp.json();
      const available = (listData.models || [])
        .filter(m =>
          Array.isArray(m.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes('generateContent') &&
          /gemini/i.test(m.name) && /flash/i.test(m.name) &&
          !/tts|image-generation|embedding|audio|live/i.test(m.name)
        )
        .map(m => m.name.replace(/^models\//, ''));
      if (available.length) models = [...new Set([...models, ...available])].slice(0, 5);
    }
  } catch (_) {}
  return models;
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return res.status(200).json({ fallback: true, reason: 'GEMINI_API_KEY missing in Vercel Environment Variables' });
  }

  try {
    let body = req.body || {};
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (_) { body = {}; }
    }

    const mode = body.mode || 'citizen';
    const models = await getActiveFlashModels(apiKey);
    const parts = [];

    if (mode === 'admin_brief') {
      const complaints = Array.isArray(body.complaints) ? body.complaints.slice(0, 30) : [];
      const prompt = `You are an AI Operations Chief for NagorikBondhu (Bangladesh Smart City Administration Portal).
Analyze these pending citizen complaints and generate a concise, actionable Executive Daily Brief for city officers.

Pending Complaints JSON:
${JSON.stringify(complaints)}

Return ONLY valid JSON with this exact schema:
{
  "headline": "<1 crisp executive summary sentence>",
  "highestRiskZone": "<Area/District with highest urgency>",
  "priorityDepartment": "<Department that needs immediate dispatch first>",
  "criticalCount": <integer>,
  "actionPlan": [
    "<Immediate dispatch step 1>",
    "<Immediate dispatch step 2>",
    "<Immediate dispatch step 3>"
  ]
}`;
      parts.push({ text: prompt });
    } else {
      const { message = '', lang = 'bn', imageBase64 = '' } = body;
      if (!String(message).trim() && !imageBase64) {
        return res.status(400).json({ error: 'Provide message or image' });
      }

      const prompt = `You are "Bondhu AI" (বন্ধু AI), the smart civic assistant for NagorikBondhu, Bangladesh's citizen service portal.
Reply in ${lang === 'en' ? 'English' : 'Bangla (বাংলা)'}. Be warm, concise (2-4 sentences), and practical.

You can:
1. Answer Bangladesh govt service questions (e-Passport fee ৳4,025, NID, Birth Registration BDRIS, Driving License, Helplines: 999 Emergency, 333 National Info, 106 ACC, 16121 Consumer Rights, 16163 Fire Service, 16430 Free Legal Aid).
2. Detect if the user is reporting a civic problem (broken road, open manhole, waterlogging, garbage, dengue, bribery, overcharging, etc.) in Bangla or Banglish, OR uploaded a photo of an issue.
3. If a civic issue or photo is present, extract structured fields so the app can auto-fill the complaint form in 1 click, AND evaluate emergency severity.

User Message: "${String(message).slice(0, 1200)}"

Return ONLY valid JSON with this exact schema:
{
  "reply": "<Helpful reply in ${lang === 'en' ? 'English' : 'Bangla'}>",
  "complaintDraft": {
    "detected": <true if user is reporting a civic issue or sent an issue photo, else false>,
    "district": "<One of: ঢাকা, চট্টগ্রাম, রাজশাহী, খুলনা, সিলেট, বরিশাল, রংপুর, ময়মনসিংহ — default ঢাকা>",
    "category": "<One of: road, water, waste, consumer, corruption>",
    "area": "<Extracted area/ward/road name, e.g., মিরপুর ১০>",
    "description": "<Clean, formal 1-2 sentence description of the issue in ${lang === 'en' ? 'English' : 'Bangla'}>"
  },
  "emergency": {
    "detected": <true if photo attached or urgent hazard mentioned, else false>,
    "level": "Critical" | "High" | "Medium" | "Low",
    "score": <integer 10-99>,
    "recommendedDept": "<e.g., DNCC / DSCC, WASA, DESCO, Fire Service (16163), Police (999), ACC (106)>",
    "immediateAction": "<1 short safety tip in ${lang === 'en' ? 'English' : 'Bangla'}>"
  }
}`;
      parts.push({ text: prompt });

      if (imageBase64 && typeof imageBase64 === 'string' && imageBase64.startsWith('data:image/')) {
        const match = imageBase64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
        if (match) {
          parts.push({ inline_data: { mime_type: match[1], data: match[2] } });
        }
      }
    }

    const errors = [];
    for (const model of models) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { temperature: 0.25, responseMimeType: 'application/json' }
        })
      });

      if (!response.ok) {
        const errText = await response.text();
        errors.push(`${model} (${response.status}): ${errText.slice(0, 80)}`);
        continue;
      }

      const data = await response.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
      const parsed = JSON.parse(cleaned);
      return res.status(200).json({ fallback: false, source: 'Gemini AI', model, ...parsed });
    }

    return res.status(200).json({ fallback: true, reason: errors.join(' | ').slice(0, 220) });
  } catch (err) {
    return res.status(200).json({ fallback: true, reason: err.message || 'Chat error' });
  }
};
