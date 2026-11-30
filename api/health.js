// Vercel serverless function: GET /api/health
const ai = require('../lib/ai');

module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(ai.health());
};
