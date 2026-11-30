// Saathi Voice - tiny zero-dependency Node server.
// Serves the static app from ./public and exposes one optional AI endpoint:
//   POST /api/extract  -> turns a spoken sentence into a structured visit record (needs GEMINI_API_KEY)
//   GET  /api/health   -> tells the app whether AI extraction is available
// If no key is set, the app still works fully using its built-in on-device parser.

const http = require('http');
const fs = require('fs');
const path = require('path');

// Minimal .env loader (no dependency): real environment variables always win.
try {
  for (const line of fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m || line.trim().startsWith('#')) continue;
    if (process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2');
  }
} catch { /* no .env file: fine */ }

const PORT = Number(process.env.PORT) || 8080;
// The .env.example placeholder counts as "not set", so copying the example unedited never turns AI on.
const RAW_KEY = (process.env.GEMINI_API_KEY || '').trim();
const GEMINI_API_KEY = RAW_KEY === 'your-gemini-api-key-here' ? '' : RAW_KEY;
const GEMINI_MODEL = (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

function sendJson(res, status, obj) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function readBody(req, limit = 20000) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > limit) {
        reject(new Error('Body too large'));
        req.destroy();
      }
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

function buildPrompt({ text, today, weekday, names, mode, current }) {
  const base = [
    'You extract structured home-visit records for ASHA community health workers in India.',
    'The input is speech-to-text output. It may be Tamil, Hindi, English or code-mixed (Tanglish/Hinglish), and may contain recognition errors.',
    `Today is ${today} (${weekday}).`,
    `Known beneficiaries (exact names): ${JSON.stringify(names || [])}.`,
    'Return ONLY a JSON object with these keys:',
    'intent: "log_visit" | "due_today" | "last_visit" | "report" | "unknown"',
    'name: string or null. If the speech clearly refers to a known beneficiary, use their exact known name. If the first name is shared by several known beneficiaries and the speech does not say which, return just the first name. Otherwise write the name as spoken, in English letters.',
    'category: "pregnant" | "newborn" | "child" | null',
    'pregnancy_month: integer 1-9 or null',
    'baby_age: string or null, for example "10 days"',
    'checks: array of short English strings, for example ["BP", "Weight", "Hb"]',
    'bp: string like "120/80" or null',
    'medicines: array of short English strings, for example ["Iron (IFA) tablets"]',
    'notes: short English string or null',
    'next_visit_date: "YYYY-MM-DD" or null. Resolve relative dates like "Tuesday", "tomorrow", "in 3 days" to a real date after today.',
    'danger_signs: array of short English strings. Include only danger signs actually reported, such as bleeding, fits, high fever, severe headache, blurred vision, swelling, baby not feeding, breathing difficulty. Ignore negated mentions like "no bleeding".',
    'Never invent information that was not said. Never give medical advice.',
  ];
  if (mode === 'correction' && current) {
    base.push(`This speech is a CORRECTION to the existing record: ${JSON.stringify(current)}.`);
    base.push('Return the full updated record: keep every field the same unless the speech changes it. intent must be "log_visit".');
  }
  base.push(`Speech: """${String(text).slice(0, 1000)}"""`);
  return base.join('\n');
}

function asStringArray(v) {
  return Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim()).slice(0, 12) : [];
}

function sanitize(r) {
  if (!r || typeof r !== 'object' || Array.isArray(r)) r = {};
  const intents = ['log_visit', 'due_today', 'last_visit', 'report', 'unknown'];
  const cats = ['pregnant', 'newborn', 'child'];
  const month = Number.parseInt(r.pregnancy_month, 10);
  return {
    intent: intents.includes(r.intent) ? r.intent : 'unknown',
    name: typeof r.name === 'string' && r.name.trim() ? r.name.trim() : null,
    category: cats.includes(r.category) ? r.category : null,
    pregnancy_month: month >= 1 && month <= 9 ? month : null,
    baby_age: typeof r.baby_age === 'string' && r.baby_age.trim() ? r.baby_age.trim() : null,
    checks: asStringArray(r.checks),
    bp: typeof r.bp === 'string' && /^\d{2,3}\/\d{2,3}$/.test(r.bp.trim()) ? r.bp.trim() : null,
    medicines: asStringArray(r.medicines),
    notes: typeof r.notes === 'string' && r.notes.trim() ? r.notes.trim().slice(0, 300) : null,
    next_visit_date: typeof r.next_visit_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.next_visit_date) ? r.next_visit_date : null,
    danger_signs: asStringArray(r.danger_signs),
  };
}

async function handleExtract(req, res) {
  if (!GEMINI_API_KEY) return sendJson(res, 503, { error: 'key not set' });
  let input;
  try {
    input = JSON.parse(await readBody(req));
  } catch {
    return sendJson(res, 400, { error: 'invalid JSON body' });
  }
  if (!input || typeof input.text !== 'string' || !input.text.trim()) {
    return sendJson(res, 400, { error: 'text is required' });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent`;
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': GEMINI_API_KEY },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: buildPrompt(input) }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0 },
      }),
      signal: controller.signal,
    });
    if (!r.ok) {
      const detail = await r.text().catch(() => '');
      console.error('Gemini error', r.status, detail.slice(0, 300));
      return sendJson(res, 502, { error: `AI provider returned ${r.status}` });
    }
    const data = await r.json();
    const raw = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
    const parsed = JSON.parse(cleaned);
    return sendJson(res, 200, { source: 'ai', record: sanitize(parsed) });
  } catch (err) {
    console.error('Extract failed:', err.message);
    return sendJson(res, 502, { error: 'AI extraction failed' });
  } finally {
    clearTimeout(timer);
  }
}

function serveStatic(req, res) {
  let urlPath;
  try {
    urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    res.writeHead(400);
    return res.end('Bad request');
  }
  if (urlPath === '/') urlPath = '/index.html';
  const filePath = path.normalize(path.join(PUBLIC_DIR, urlPath));
  if (!filePath.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  fs.readFile(filePath, (err, buf) => {
    if (err) {
      // Missing asset (has a file extension): real 404, so a broken .js/.css is not served as HTML
      if (path.extname(filePath)) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Not found');
      }
      // Single-page app: extension-less unknown paths fall back to index.html
      return fs.readFile(path.join(PUBLIC_DIR, 'index.html'), (err2, html) => {
        if (err2) {
          res.writeHead(404);
          return res.end('Not found');
        }
        res.writeHead(200, { 'Content-Type': MIME['.html'] });
        res.end(html);
      });
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
    res.end(buf);
  });
}

const server = http.createServer(async (req, res) => {
  if (req.url.startsWith('/api/health')) {
    return sendJson(res, 200, { ok: true, ai: Boolean(GEMINI_API_KEY), model: GEMINI_API_KEY ? GEMINI_MODEL : null });
  }
  if (req.url.startsWith('/api/extract')) {
    if (req.method !== 'POST') return sendJson(res, 405, { error: 'POST only' });
    return handleExtract(req, res);
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405);
    return res.end();
  }
  return serveStatic(req, res);
});

server.listen(PORT, () => {
  console.log(`Saathi Voice running on http://localhost:${PORT}`);
  console.log(GEMINI_API_KEY ? `AI extraction: ON (${GEMINI_MODEL})` : 'AI extraction: key not set - using on-device parser');
});
