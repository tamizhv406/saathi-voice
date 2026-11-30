# Saathi Voice 🎙️

**A voice-first logbook for ASHA health workers in India.**
After each home visit, the ASHA worker speaks one sentence in Tamil, Hindi, English or a mix of them. Saathi Voice turns it into a structured visit record, reads it back, and saves it when she says "yes".

> Built for **Build for Bharat** (Scaler × Wispr Flow) under the theme **Healthcare access**.

---

## The problem

ASHA workers visit pregnant women, new mothers and newborns door to door. After each visit, they write details in paper registers and then re-type them into government apps, often in English menus on low-end phones, late at night, from memory. Records end up delayed or incomplete, and follow-up visits get missed.

## The core flow (works end to end)

1. **Speak.** Tap the big mic and say:
   *"Meena, seventh month, BP 120 by 80, iron tablets given, next visit Tuesday."*
2. **See it.** The live transcript appears, then a visit card is filled in: name, category, pregnancy month, BP, checks, medicines, next visit date (converted from "Tuesday" to the actual date).
3. **Hear it.** The app reads the record back aloud in her language and asks "Shall I save?"
4. **Confirm or correct by voice.** "Yes" / "சரி" / "हाँ" saves it. A correction such as *"No, next visit Wednesday"* changes only that field and reads back just the change.
5. **Plan the day.** The home screen and the 🔊 button tell her who is due today and who is overdue.

Extra voice commands: *"Who is due today?"*, *"When did I last visit Meena?"*, *"Make my report"*.

## When things go wrong

| Situation | What Saathi Voice does |
|---|---|
| Noisy room or low confidence | Says *"It's noisy. Please say that again, closer to the phone."* After two failed tries, opens the form pre-filled with whatever was heard, so she can tap to finish. |
| Two people with the same name (e.g. Priya K and Priya M) | Asks *"Priya K or Priya M?"* and accepts a spoken answer ("K", "second") or a tap. |
| Unknown name | Treats it as a new beneficiary and labels it clearly. |
| Next visit date missing | Asks only for the date: *"When is the next visit?"* |
| Danger signs mentioned (bleeding, fits, fever, severe headache, baby not feeding…) | Shows a red banner and says *"This may be urgent. Please contact your ANM or the nearest PHC now"*, with a one-tap call button. It **never** diagnoses or gives medical advice. Negations like "no bleeding" are ignored. |
| Mixed languages ("Meena ku BP check panniten") | Handled. Fields are stored in English and spoken back in her chosen language. |
| English words spoken while Tamil or Hindi is selected (Chrome writes "month" as "மந்த்", "next" as "नेक्स्ट") | Converted back to English word by word before parsing, so the month, medicines and next visit date are still found. |
| Not understood at all | Explains with an example of what to say. |
| No microphone / unsupported browser / speech service unreachable | Explains clearly and offers a "type the sentence" box. |

## Quick start

Requirements: **Docker** (with Docker Compose) and **Google Chrome or Microsoft Edge** for voice input.

```bash
git clone https://github.com/<your-username>/saathi-voice.git
cd saathi-voice
docker compose up --build
```

Open **http://localhost:8080** in Chrome and allow microphone access.

The app runs fully **without any API key**, using its built-in on-device parser. The badge in the top bar shows "On-device".

### Optional: AI understanding (any language, freer speech)

```bash
cp .env.example .env
# edit .env and set GEMINI_API_KEY=...
docker compose up --build
```

The badge changes to "AI: on". If the AI call fails or the key is not set, the app automatically falls back to the on-device parser.

### Without Docker

```bash
node server.js     # Node 18+, no npm install needed
```

### Deploy on Vercel

Import the repo at [vercel.com/new](https://vercel.com/new) and click **Deploy**. No settings are needed: `vercel.json` serves `public/` as the static app and `api/health.js` / `api/extract.js` run as serverless functions (they share `lib/ai.js` with `server.js`). To turn AI on, add `GEMINI_API_KEY` under **Project → Settings → Environment Variables** and redeploy.

## Try it (demo script)

Choose your language from the top-right dropdown (தமிழ் / हिन्दी / English), tap the mic and say:

| Say | What you'll see |
|---|---|
| "Meena, seventh month, BP 120 by 80, iron tablets given, next visit Tuesday" | A full visit card, read back, ready to save |
| "மீனா ஏழாவது மாதம் பிபி 120 பை 80 அடுத்த வருகை செவ்வாய்" | Same card from Tamil speech |
| "मीना सातवां महीना बीपी 120 बटा 80 आयरन दिया अगली विज़िट मंगलवार" | Same card from Hindi speech |
| "Priya, baby 10 days old, weight checked, BCG given" | Asks "Priya K or Priya M?", then asks for the next visit date |
| "Sunita, fifth month, bleeding and severe headache, next visit tomorrow" | Urgent banner + call PHC |
| Then: "No, next visit Wednesday" | Only the date changes |
| "Who is due today?" / "Make my report" | Spoken due list / monthly report screen |

No mic? Open **"No mic? Type the sentence instead"** on the home screen and use the sample buttons (Tamil, Hindi and English samples).

### Demo data

The app starts with six families, each with a full visit history recorded in their own language:

| Language | Beneficiaries |
|---|---|
| தமிழ் | Meena S (pregnant, month 6, due today), Kavya (child, 9 months, due today) |
| हिन्दी | Sunita Devi (pregnant, month 5, overdue), Pooja Yadav (pregnant, month 9) |
| English | Priya K (pregnant, month 8, due today), Priya M (newborn, 10 days, due today) |

**Settings → Reset demo data** restores them at any time.

### Test cases: 2 patients per language

Speak these (or tap the matching button under "No mic? Type the sentence instead"). Each one is also an automated test in `tests/parser.test.js`.

| Language | Patient | Say | Expected card |
|---|---|---|---|
| தமிழ் | Meena S | மீனா ஏழாவது மாசம் பிபி 120 பை 80 இரும்பு மாத்திரை கொடுத்தேன் அடுத்த வருகை செவ்வாய் | Pregnant, month 7, BP 120/80, Iron tablets, next visit Tuesday |
| தமிழ் | Kavya | காவ்யா குழந்தை 9 மாசம் எடை பார்த்தேன் அடுத்த வருகை அடுத்த வாரம் | Child, 9 months, Weight checked, next visit in 1 week |
| हिन्दी | Pooja Yadav | पूजा नौवां महीना बीपी 130 बटा 85 आयरन दिया अगली विज़िट शुक्रवार | Pregnant, month 9, BP 130/85, Iron tablets, next visit Friday |
| हिन्दी | Sunita Devi | सुनीता पांचवां महीना खून बह रहा है तेज़ सिरदर्द अगली विज़िट कल | Pregnant, month 5, **red urgent banner** (Bleeding, Severe headache), next visit tomorrow |
| English | Priya K | Priya K, eighth month, BP 124 by 82, calcium given, next visit Friday | Pregnant, month 8, BP 124/82, Calcium, next visit Friday |
| English | Priya M | Priya M, baby 10 days old, weight checked, BCG given, next visit in 7 days | Newborn, 10 days, BCG vaccine, next visit in 7 days |

Then say **"yes" / "சரி" / "हाँ"** to save, or a correction such as **"No, next visit Wednesday"**.

## How it works

```
Browser (Chrome/Edge)                         Node server (Docker)
┌──────────────────────────────┐             ┌───────────────────────────────┐
│ Web Speech API  ── speech→text│             │ GET  /           static app   │
│ On-device parser (parser.js)  │──optional──▶│ POST /api/extract → Gemini    │
│ Speech synthesis ── read-back │             │ GET  /api/health  key status  │
│ localStorage ── records       │             └───────────────────────────────┘
└──────────────────────────────┘
```

- `public/app.js`: voice flow, confirmation loop, corrections, screens
- `public/parser.js`: on-device extraction (names with fuzzy matching, pregnancy month, baby age, BP, medicines, checks, dates, danger signs, yes/no) for English, Tamil, Hindi and code-mixed speech
- `server.js`: zero-dependency Node server, plus an optional AI extraction endpoint (the key stays on the server)
- `tests/parser.test.js`: run with `node tests/parser.test.js`

## Third-party dependencies

| Dependency | Used for | Cost | Risk |
|---|---|---|---|
| Browser Web Speech API (Chrome/Edge) | Speech-to-text in ta-IN, hi-IN, en-IN | Free | Chrome sends audio to Google's servers. Needs internet. Not available in all browsers. |
| Browser speech synthesis | Reading records back | Free | Tamil/Hindi voices depend on the device. Falls back to English if no voice is installed. |
| Google Gemini API (optional) | Understanding free-form, code-mixed speech | Pay-per-use, very low per request | Key and quota needed. Falls back to the on-device parser if unavailable. |

## Safety and privacy

- Records only. **Never diagnoses, never gives medical advice.**
- Danger signs always point to the ANM / PHC.
- In this prototype, records stay in the browser's local storage on the device. Nothing is sent anywhere except speech (to the browser's speech service) and, only if a key is set, the transcript (to the AI endpoint).

## Limitations and roadmap

- Prototype: demo data and single-device storage. No login or sync yet.
- Next: offline speech recognition, sync to a secure backend, export in the official reporting formats used by block health offices, more Indian languages, and a pilot with ASHA workers in one block in Tamil Nadu.

## License

MIT
