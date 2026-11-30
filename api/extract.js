// Vercel serverless function: POST /api/extract (needs GEMINI_API_KEY in the Vercel project settings)
const ai = require('../lib/ai');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  let input = req.body;
  if (typeof input === 'string') {
    try { input = JSON.parse(input); } catch { return res.status(400).json({ error: 'invalid JSON body' }); }
  }
  const { status, body } = await ai.extract(input);
  res.status(status).json(body);
};
