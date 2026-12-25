// Vercel Serverless Function (CommonJS) — Bondhu AI v5.2 (Auto-Model Discovery + Actionable Advisor)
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
        text: `You are "Bondhu AI" (বন্ধু AI), an intelligent, warm, practical assistant for NagorikBondhu (Bangladesh Smart Citizen Portal).

CRITICAL BEHAVIOR RULES:
1. ALWAYS answer the user's exact question directly with clear, practical, step-by-step guidance!
   - If the user asks "আমার এখানে ম্যানহোলের ঢাকনা উঠে গেছে এখন কি করবো" (or any typo like "ডাক না" for "ঢাকনা"), immediately give 2-3 clear safety + reporting steps (mark the open manhole with a stick/red cloth to prevent accidents, call 999 or City Corporation hotline, and submit via NagorikBondhu) AND set complaintDraft.detected = true and emergency.detected = true (Critical).
   - If the user asks "এই সমস্যা হলে কী করবো?" for drain/waterlogging, garbage, broken road, streetlight, live wire, gas leak, bribery, overcharging, passport, NID, birth certificate, or police GD — give the EXACT steps, right hotline number (999, 333, 106, 16121, 16162 WASA, 16163 Fire, 16120 DESCO, 16430 Legal Aid), and how to report it here.
2. NEVER mistake "এখন কি করবো" / "কি করবো" (what should I do?) for "তুমি কেমন আছো / কি করো?" (how are you?).
3. Match the user's language (Bangla, Banglish, or English). Be concise, warm, and super helpful.
4. Only set complaintDraft.detected = true when the user mentions a specific civic problem or attaches an issue photo.
${audioBase64 ? '5. Listen to the attached voice recording, transcribe it accurately into "transcript", and reply naturally to it.' : ''}

Recent Conversation:
${recentHistory || '(New conversation)'}

Latest User Message: "${String(message).slice(0, 1000)}"

Return ONLY valid JSON:
{
  "transcript": "<transcribed user voice if audio attached, else empty string>",
  "reply": "<helpful, direct, step-by-step conversational reply>",
  "complaintDraft": {
    "detected": <true ONLY if user described a concrete civic issue like broken road/garbage/drain/manhole/bribe/streetlight/waterlogging OR attached an issue photo, else false>,
    "district": "<ঢাকা|চট্টগ্রাম|রাজশাহী|খুলনা|সিলেট|বরিশাল|রংপুর|ময়মনসিংহ>",
    "category": "<road|water|waste|consumer|corruption>",
    "area": "<extracted area/road or empty>",
    "description": "<clean 1-2 sentence issue description>"
  },
  "emergency": {
    "detected": <true ONLY if photo attached or concrete urgent hazard mentioned, else false>,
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

    const models = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-flash-latest'];
    const errors = [];

    for (const model of models) {
      const r = await callGemini(apiKey, model, parts, 1200, 0.4);
      if (r.ok) {
        return res.status(200).json({ fallback: false, source: 'Gemini AI', model: r.model, ...r.parsed });
      }
      errors.push(r.error);
      if (r.status === 401 || r.status === 403) break;
    }

    const discovered = await discoverFlashModel(apiKey, models);
    if (discovered) {
      const r = await callGemini(apiKey, discovered, parts, 1200, 0.4);
      if (r.ok) {
        return res.status(200).json({ fallback: false, source: 'Gemini AI', model: r.model, ...r.parsed });
      }
      errors.push(r.error);
    }

    return res.status(200).json({ fallback: true, reason: errors.join(' | ') || 'Model unavailable' });
  } catch (err) {
    return res.status(200).json({ fallback: true, reason: err.message || 'Chat error' });
  }
};
