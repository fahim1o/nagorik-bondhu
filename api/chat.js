// Vercel Serverless Function (CommonJS) — Nagorik AI v7.0 (Warm Friendly Assistant + Site Actions)
let cachedWorkingModel = null;

async function getCandidateModels(apiKey) {
  const candidates = [];
  if (cachedWorkingModel) candidates.push(cachedWorkingModel);

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (resp.ok) {
      const data = await resp.json();
      const discovered = (data.models || [])
        .filter(m => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
        .map(m => String(m.name || '').replace(/^models\//, ''))
        .filter(name => /^(gemini-|gemma-)/i.test(name) && !/tts|image|audio|embedding|live|vision|robotics|computer|aqa|bisociat/i.test(name));

      // Prefer lite/flash models that have generous free-tier quotas, spread across families
      discovered.sort((a, b) => {
        const score = (n) => {
          if (/gemini-.*flash-lite/i.test(n)) return 95;
          if (/gemini-flash-lite-latest/i.test(n)) return 94;
          if (/gemini-3.*flash/i.test(n)) return 90;
          if (n === 'gemini-flash-latest') return 85;
          if (/gemini-2\.5-flash$/i.test(n)) return 80;
          if (/flash/i.test(n)) return 75;
          if (/gemma-3-27b/i.test(n)) return 65;
          if (/gemma-3-12b/i.test(n)) return 60;
          return 40;
        };
        return score(b) - score(a);
      });

      for (const m of discovered) {
        if (!candidates.includes(m)) candidates.push(m);
      }
    }
  } catch (_) {}

  if (!candidates.includes('gemini-flash-lite-latest')) candidates.push('gemini-flash-lite-latest');
  if (!candidates.includes('gemini-flash-latest')) candidates.push('gemini-flash-latest');
  return candidates.slice(0, 6);
}

async function callGemini(apiKey, model, parts, maxOutputTokens, temperature, timeoutMs = 6500) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const isGemma = /^gemma-/i.test(model);
  const genConfig = { temperature, maxOutputTokens };
  if (!isGemma) genConfig.responseMimeType = 'application/json';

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
        msg = errBody?.error?.message ? `: ${String(errBody.error.message).slice(0, 75)}` : '';
      } catch (_) {}
      return { ok: false, status: response.status, error: `${model} (${response.status}${msg})` };
    }

    const data = await response.json();
    const rawParts = data?.candidates?.[0]?.content?.parts || [];
    const rawText = rawParts.map(p => p.text || '').join('\n').trim();
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return { ok: false, status: 200, error: `${model} (no JSON)` };
    try {
      cachedWorkingModel = model;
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
      const { message = '', lang = 'bn', imageBase64 = '', audioBase64 = '', history = [] } = body;
      if (!String(message).trim() && !imageBase64 && !audioBase64) {
        return res.status(400).json({ error: 'Provide message, image, or audio' });
      }

      const recentHistory = Array.isArray(history)
        ? history.slice(-8).map(m => `${m.role === 'user' ? 'User' : 'Nagorik AI'}: ${String(m.text || '').slice(0, 240)}`).join('\n')
        : '';

      parts.push({
        text: `You are "Nagorik AI" (নাগরিক AI), a super warm, friendly, empathetic, and smart AI assistant for NagorikBondhu (Bangladesh Smart Citizen Portal).

PERSONALITY & TONE:
- Be genuinely friendly, polite, and human-like (like a helpful Bangladeshi friend who knows everything about civic services!).
- Match the user's language naturally (Bangla, Banglish, or English). Use light, warm emojis where helpful.
- Answer ANY question directly and clearly — civic issues, govt services (Passport ৳4,025, NID, Birth Reg, BRTA, Police GD, Land), hotlines (999, 333, 106, 16121, 16162 WASA, 16163 Fire, 16120 DESCO, 16430 Legal Aid), or general chat.
- SMART SITE ACTIONS:
  - If user wants to complain (e.g. "অভিযোগ করতে চাই", "ময়লা নিয়ে অভিযোগ", "রাস্তা ভাঙা") -> set "siteAction": "open_complaint_form" and "complaintDraft.detected": true with the right category (road/water/waste/consumer/corruption).
  - Map/pin -> "open_map" | Emergency/999 -> "open_sos" | Blood/Hospital -> "open_blood" | Passport/Fees -> "open_fees" | Police GD -> "open_gd" | City Hub/Tax -> "open_cityhub" | Otherwise -> "none".
${audioBase64 ? '- Transcribe the attached voice recording into "transcript" and reply warmly.' : ''}

Recent Conversation:
${recentHistory || '(New conversation)'}

Latest User Message: "${String(message).slice(0, 1000)}"

Return ONLY valid JSON:
{
  "transcript": "<transcribed user voice if audio attached, else empty string>",
  "reply": "<warm, friendly, natural, helpful reply>",
  "siteAction": "none"|"open_complaint_form"|"open_map"|"open_sos"|"open_cityhub"|"open_blood"|"open_fees"|"open_gd"|"open_land"|"open_commute",
  "complaintDraft": {
    "detected": <true if user wants to complain or describes a civic issue or attaches an issue photo, else false>,
    "district": "<exact Bangladesh district name in Bangla from the 64 districts, e.g. নোয়াখালী, কুমিল্লা, ঢাকা, চট্টগ্রাম, সিলেট, etc. Default ঢাকা only if no district is mentioned>",
    "category": "<road|water|waste|consumer|corruption>",
    "area": "<extracted area/road or empty>",
    "description": "<clean 1-2 sentence issue description>"
  },
  "emergency": {
    "detected": <true if photo attached or urgent hazard mentioned, else false>,
    "level": "Critical"|"High"|"Medium"|"Low",
    "score": <10-99>,
    "recommendedDept": "<DNCC/DSCC, WASA (16162), DESCO (16120), Fire Service (16163), Police (999), ACC (106)>",
    "immediateAction": "<1 short practical safety tip>"
  }
}`
      });

      if (imageBase64 && typeof imageBase64 === 'string' && imageBase64.startsWith('data:image/')) {
        const match = imageBase64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
        if (match) parts.push({ inline_data: { mime_type: match[1], data: match[2] } });
      }

      if (audioBase64 && typeof audioBase64 === 'string' && audioBase64.startsWith('data:audio/')) {
        const match = audioBase64.match(/^data:(audio\/[a-zA-Z0-9.+-]+)(?:;[^,]*)?;base64,(.+)$/);
        if (match) parts.push({ inline_data: { mime_type: match[1], data: match[2] } });
      }
    }

    const models = await getCandidateModels(apiKey);
    const errors = [];

    for (const model of models) {
      const r = await callGemini(apiKey, model, parts, 850, 0.5, 6500);
      if (r.ok) {
        return res.status(200).json({ fallback: false, source: 'Gemini AI', model: r.model, ...r.parsed });
      }
      errors.push(r.error);
      if (r.status === 401 || r.status === 403) break;
    }

    return res.status(200).json({ fallback: true, reason: errors.slice(0, 2).join(' | ') || 'Model unavailable' });
  } catch (err) {
    return res.status(200).json({ fallback: true, reason: err.message || 'Chat error' });
  }
};
