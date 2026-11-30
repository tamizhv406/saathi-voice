// Shared AI extraction logic, used by the local Node server (server.js)
// and by the Vercel serverless functions (api/health.js, api/extract.js).

function config() {
  // The .env.example placeholder counts as "not set", so copying the example unedited never turns AI on.
  const raw = (process.env.GEMINI_API_KEY || '').trim();
  const key = raw === 'your-gemini-api-key-here' ? '' : raw;
  const model = (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
  return { key, model };
}

function health() {
  const { key, model } = config();
  return { ok: true, ai: Boolean(key), model: key ? model : null };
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

/** Turn a request body into { status, body } for the HTTP response. */
async function extract(input) {
  const { key, model } = config();
  if (!key) return { status: 503, body: { error: 'key not set' } };
  if (!input || typeof input.text !== 'string' || !input.text.trim()) {
    return { status: 400, body: { error: 'text is required' } };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: buildPrompt(input) }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0 },
      }),
      signal: controller.signal,
    });
    if (!r.ok) {
      const detail = await r.text().catch(() => '');
      console.error('Gemini error', r.status, detail.slice(0, 300));
      return { status: 502, body: { error: `AI provider returned ${r.status}` } };
    }
    const data = await r.json();
    const raw = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
    return { status: 200, body: { source: 'ai', record: sanitize(JSON.parse(cleaned)) } };
  } catch (err) {
    console.error('Extract failed:', err.message);
    return { status: 502, body: { error: 'AI extraction failed' } };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { config, health, extract, buildPrompt, sanitize };
