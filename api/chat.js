// Vercel Serverless Function (CommonJS) — Bondhu AI v6.1 (Auto-Discovering Gemini + Site Actions)
let cachedWorkingModel = null;

async function getCandidateModels(apiKey) {
  const candidates = [];
  if (cachedWorkingModel) candidates.push(cachedWorkingModel);
  candidates.push('gemini-flash-latest');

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
        .filter(name => /^gemini-/i.test(name) && /flash/i.test(name) && !/tts|image|audio|embedding|live|vision|robotics|computer/i.test(name));

      // Sort newest/best flash models first (e.g., gemini-3 / gemini-2.5 / latest)
      discovered.sort((a, b) => {
        const score = (n) => {
          if (n === 'gemini-flash-latest') return 100;
          if (/gemini-3/i.test(n) && !/lite/i.test(n)) return 90;
          if (/gemini-3.*lite/i.test(n)) return 85;
          if (/gemini-2\.5-flash$/i.test(n)) return 70;
          if (/flash/i.test(n) && !/lite/i.test(n)) return 60;
          return 50;
        };
        return score(b) - score(a);
      });

      for (const m of discovered) {
        if (!candidates.includes(m)) candidates.push(m);
      }
    }
  } catch (_) {}

  return candidates.slice(0, 4);
}

async function callGemini(apiKey, model, parts, maxOutputTokens, temperature, timeoutMs = 8000) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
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
      }),
      signal: controller.signal
    });
    clearTimeout(timer);

    if (!response.ok) {
      let msg = '';
      try {
        const errBody = await response.json();
        msg = errBody?.error?.message ? `: ${String(errBody.error.message).slice(0, 90)}` : '';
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
        ? history.slice(-8).map(m => `${m.role === 'user' ? 'User' : 'Bondhu AI'}: ${String(m.text || '').slice(0, 240)}`).join('\n')
        : '';

      parts.push({
        text: `You are "Bondhu AI" (বন্ধু AI), a super-intelligent, natural, Gemini-like AI assistant built into NagorikBondhu (Bangladesh Smart Citizen Portal).

CORE PERSONALITY & INTELLIGENCE:
1. Answer ANY question the user asks naturally, accurately, and warmly — just like Gemini!
   - Whether they ask about civic problems, govt services (Passport, NID, Birth Reg, BRTA, Police GD, Land), Bangladesh hotlines (999, 333, 106, 16121, 16162 WASA, 16163 Fire, 16120 DESCO, 16430 Legal Aid), or general everyday questions — give a clear, direct, helpful answer!
   - Match their language (Bangla, Banglish, or English).
2. SMART SITE ACTIONS (VERY IMPORTANT):
   - If the user says they want to file a complaint (e.g. "অভিযোগ করতে চাই", "ময়লা নিয়ে একটা অভিযোগ", "রাস্তা ভাঙা অভিযোগ দিবো", "obojog korte chai") -> set "siteAction": "open_complaint_form" AND set "complaintDraft.detected": true with the right category (road/water/waste/consumer/corruption) so the site IMMEDIATELY opens and pre-fills the complaint form for them!
   - If they ask to see the map / pin hazard -> "siteAction": "open_map"
   - If they ask for emergency SOS / 999 / fire / ambulance -> "siteAction": "open_sos"
   - If they ask for blood donor / hospital fees -> "siteAction": "open_blood"
   - If they ask for passport / NID / govt fees -> "siteAction": "open_fees"
   - If they ask for Police GD / legal aid -> "siteAction": "open_gd"
   - If they ask for city corporation / tax / 24h ticket -> "siteAction": "open_cityhub"
   - Otherwise -> "siteAction": "none"
3. If the user asks "এখন কি করবো" (what should I do?) for a problem like open manhole, drain, garbage, etc., give clear 1-2-3 steps + hotline + complaintDraft.
${audioBase64 ? '4. Transcribe the attached voice recording accurately into "transcript" and reply to it.' : ''}

Recent Conversation:
${recentHistory || '(New conversation)'}

Latest User Message: "${String(message).slice(0, 1000)}"

Return ONLY valid JSON:
{
  "transcript": "<transcribed user voice if audio attached, else empty string>",
  "reply": "<natural, intelligent, helpful Gemini-style reply>",
  "siteAction": "none"|"open_complaint_form"|"open_map"|"open_sos"|"open_cityhub"|"open_blood"|"open_fees"|"open_gd"|"open_land"|"open_commute",
  "complaintDraft": {
    "detected": <true if user wants to complain or describes a civic issue or attaches an issue photo, else false>,
    "district": "<ঢাকা|চট্টগ্রাম|রাজশাহী|খুলনা|সিলেট|বরিশাল|রংপুর|ময়মনসিংহ>",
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
      const r = await callGemini(apiKey, model, parts, 1000, 0.45, 8000);
      if (r.ok) {
        return res.status(200).json({ fallback: false, source: 'Gemini AI', model: r.model, ...r.parsed });
      }
      errors.push(r.error);
      if (r.status === 401 || r.status === 403 || r.status === 429) break;
    }

    return res.status(200).json({ fallback: true, reason: errors.join(' | ') || 'Model unavailable' });
  } catch (err) {
    return res.status(200).json({ fallback: true, reason: err.message || 'Chat error' });
  }
};
