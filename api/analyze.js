// Vercel Serverless Function (CommonJS)
// Multimodal AI Emergency Detector (Text + Photo) with Auto Model Discovery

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

    const { text = '', category = 'road', district = '', area = '', imageBase64 = '' } = body;

    if (!String(text).trim() && !imageBase64) {
      return res.status(400).json({ error: 'Provide complaint text or image' });
    }

    const prompt = `You are an emergency triage AI for NagorikBondhu, a Bangladesh Smart Citizen Service Portal.
Carefully inspect the attached photo (if provided) and the citizen's complaint text to determine how urgent/emergency the situation is.

Context:
- District: ${district || 'Unknown'}
- Area: ${area || 'Unknown'}
- Category: ${category}
- Complaint Description: "${String(text).slice(0, 1500)}"

Return ONLY valid JSON with this exact schema:
{
  "level": "Critical" | "High" | "Medium" | "Low",
  "score": <integer from 10 to 99>,
  "reasonBn": "<1-2 concise sentences in Bangla explaining the emergency level and specifically describing what is visible in the photo>",
  "reasonEn": "<1-2 concise sentences in English explaining the emergency level and specifically describing what is visible in the photo>",
  "recommendedDept": "<Most appropriate Bangladesh authority, e.g., Fire Service (16163), DNCC / DSCC, WASA, DESCO/DPDC, ACC (106), Police (999), LGED>",
  "immediateActionBn": "<1 short practical safety or immediate action tip in Bangla>",
  "immediateActionEn": "<1 short practical safety or immediate action tip in English>"
}

Scoring guide:
- Critical (75-99): Immediate danger to human life/safety (fire, smoke, gas leak, fallen live electrical wire, collapsed road/bridge, open deep manhole, severe accident, major flood).
- High (50-74): Serious civic hazard, severe waterlogging, big broken road/pothole, clogged/overflowing drain, bribery/corruption, dengue/health hazard, dark unsafe street.
- Medium (30-49): Standard civic disruption (garbage pileup, broken streetlight, overcharging, footpath encroachment).
- Low (10-29): Minor or general maintenance issue.`;

    const parts = [{ text: prompt }];

    if (imageBase64 && typeof imageBase64 === 'string' && imageBase64.startsWith('data:image/')) {
      const match = imageBase64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (match) {
        parts.push({
          inline_data: {
            mime_type: match[1],
            data: match[2]
          }
        });
      }
    }

    // 1. Auto-discover active Flash models for this API key, with safe defaults
    let models = ['gemini-2.5-flash', 'gemini-2.5-flash-lite'];
    try {
      const listResp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`);
      if (listResp.ok) {
        const listData = await listResp.json();
        const available = (listData.models || [])
          .filter(m =>
            Array.isArray(m.supportedGenerationMethods) &&
            m.supportedGenerationMethods.includes('generateContent') &&
            /gemini/i.test(m.name) &&
            /flash/i.test(m.name) &&
            !/tts|image-generation|embedding|audio|live/i.test(m.name)
          )
          .map(m => m.name.replace(/^models\//, ''));
        if (available.length) {
          models = [...new Set([...models, ...available])].slice(0, 5);
        }
      }
    } catch (_) {}

    const errors = [];

    for (const model of models) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json'
          }
        })
      });

      if (!response.ok) {
        const errText = await response.text();
        errors.push(`${model} (${response.status}): ${errText.slice(0, 90)}`);
        continue;
      }

      const data = await response.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
      const parsed = JSON.parse(cleaned);

      const allowedLevels = ['Critical', 'High', 'Medium', 'Low'];
      const level = allowedLevels.includes(parsed.level) ? parsed.level : 'Medium';
      const score = Math.max(10, Math.min(99, parseInt(parsed.score, 10) || 50));

      return res.status(200).json({
        fallback: false,
        source: 'Gemini AI',
        model,
        level,
        score,
        reasonBn: String(parsed.reasonBn || '').slice(0, 280),
        reasonEn: String(parsed.reasonEn || '').slice(0, 280),
        recommendedDept: String(parsed.recommendedDept || '').slice(0, 80),
        immediateActionBn: String(parsed.immediateActionBn || '').slice(0, 200),
        immediateActionEn: String(parsed.immediateActionEn || '').slice(0, 200)
      });
    }

    return res.status(200).json({ fallback: true, reason: errors.join(' | ').slice(0, 220) || 'No active Gemini model responded' });
  } catch (err) {
    return res.status(200).json({ fallback: true, reason: err.message || 'Analysis error' });
  }
};
