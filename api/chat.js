// Vercel Serverless Function (CommonJS) — Bondhu AI v4.0 (ChatGPT-Style Conversational + Vision + Native Audio)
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
        text: `You are "Bondhu AI" (বন্ধু AI), an intelligent, warm, ChatGPT-like conversational assistant for NagorikBondhu (Bangladesh Smart Citizen Portal).

CONVERSATION STYLE (CRITICAL):
- Talk naturally like a smart, friendly human assistant (like ChatGPT). NEVER sound robotic or repeat canned menus.
- Match the user's language and vibe: if they write Banglish (e.g. "ki koro", "ekta problem ache"), reply naturally in friendly Bangla or Banglish; if Bangla, reply in Bangla; if English, reply in English.
- If the user just says "hi", "ki koro", or "ekta problem ache", chat naturally and ask what happened or how you can help—do NOT trigger complaintDraft unless they actually describe a specific civic problem or upload an issue photo!
- You can answer general questions, Bangladesh govt services (Passport ৳4,025, NID, BDRIS, BRTA, 999/333/106/16121/16430), DNCC Clean City info, and civic issues.
${audioBase64 ? '- Listen to the attached voice recording, transcribe it accurately into "transcript", and reply naturally to it.' : ''}

Recent Conversation:
${recentHistory || '(New conversation)'}

Latest User Message: "${String(message).slice(0, 1000)}"

Return ONLY valid JSON:
{
  "transcript": "<transcribed user voice if audio attached, else empty string>",
  "reply": "<natural, helpful, ChatGPT-style conversational reply>",
  "complaintDraft": {
    "detected": <true ONLY if user described a concrete civic issue like broken road/garbage/drain/manhole/bribe OR attached an issue photo, else false>,
    "district": "<ঢাকা|চট্টগ্রাম|রাজশাহী|খুলনা|সিলেট|বরিশাল|রংপুর|ময়মনসিংহ>",
    "category": "<road|water|waste|consumer|corruption>",
    "area": "<extracted area/road or empty>",
    "description": "<clean 1-2 sentence issue description>"
  },
  "emergency": {
    "detected": <true ONLY if photo attached or concrete urgent hazard mentioned, else false>,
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

      if (audioBase64 && typeof audioBase64 === 'string' && audioBase64.startsWith('data:audio/')) {
        const match = audioBase64.match(/^data:(audio\/[a-zA-Z0-9.+-]+)(?:;[^,]*)?;base64,(.+)$/);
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
          generationConfig: { temperature: 0.45, maxOutputTokens: 450, responseMimeType: 'application/json' }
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
