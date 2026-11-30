/* Saathi Voice - on-device parser.
 * Turns a spoken sentence (English, Tamil, Hindi or code-mixed) into a visit record
 * without any API key. Used as the fallback when AI extraction is unavailable.
 * Works in the browser (window.SaathiParser) and in Node (module.exports) for tests.
 */
(function (root) {
  'use strict';

  // ---------- helpers ----------
  function pad(n) { return String(n).padStart(2, '0'); }
  function ymd(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
  function addDays(d, n) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; }

  // English words that Chrome's ta-IN / hi-IN recogniser writes in Tamil or Devanagari script
  // (e.g. "மந்த்" for "month", "नेक्स्ट" for "next"). Matched as whole tokens only in normalize().
  const LOANWORDS = {
    'மந்த்':'month','மன்த்':'month','மந்து':'month','மாண்ட்':'month','மந்த்ஸ்':'months',
    'நெக்ஸ்ட்':'next','நெக்ஸ்':'next','விசிட்':'visit','விஸிட்':'visit','விசிட்டு':'visit',
    'மண்டே':'monday','மன்டே':'monday','டியூஸ்டே':'tuesday','ட்யூஸ்டே':'tuesday','டூஸ்டே':'tuesday','டியூஸ்டேய்':'tuesday','ட்யூஸ்டேய்':'tuesday',
    'வெட்னஸ்டே':'wednesday','வென்ஸ்டே':'wednesday','வெனஸ்டே':'wednesday','வெட்னெஸ்டே':'wednesday',
    'தர்ஸ்டே':'thursday','தஸ்டே':'thursday','தர்ஸ்டேய்':'thursday',
    'ஃப்ரைடே':'friday','பிரைடே':'friday','ப்ரைடே':'friday','ஃபிரைடே':'friday',
    'சாட்டர்டே':'saturday','சட்டர்டே':'saturday','சாட்டர்டேய்':'saturday','சண்டே':'sunday','சன்டே':'sunday',
    'டுமாரோ':'tomorrow','டுமோரோ':'tomorrow','டுமாரோவ்':'tomorrow',
    'டே':'day','டேஸ்':'days','வீக்':'week','வீக்ஸ்':'weeks','ஓல்ட்':'old',
    'பேபி':'baby','வெயிட்':'weight','வெய்ட்':'weight','செக்':'check','செக்டு':'checked','செக்கப்':'checkup',
    'பிளீடிங்':'bleeding','ப்ளீடிங்':'bleeding','ஃபீவர்':'fever','பீவர்':'fever','ஹெட்டேக்':'headache','ஹெடேக்':'headache',
    'டேப்லட்ஸ்':'tablets','டேப்லெட்ஸ்':'tablets','டேப்லெட்':'tablet','டேப்லட்':'tablet','அயன்':'iron','அயர்ன்':'iron','ஐயன்':'iron',
    'கிவென்':'given','கிவன்':'given','பை':'by',
    'செவன்த்':'seventh','செவன்':'seven','எய்த்':'eighth','எயித்':'eighth','ஃபிஃப்த்':'fifth','பிஃப்த்':'fifth',
    'சிக்ஸ்த்':'sixth','நைன்த்':'ninth','ஃபோர்த்':'fourth','போர்த்':'fourth','தேர்ட்':'third','செகண்ட்':'second','ஃபர்ஸ்ட்':'first',
    'பிரக்னன்ட்':'pregnant','ப்ரெக்னன்ட்':'pregnant','பிரெக்னன்ட்':'pregnant',
    'எஸ்':'yes','யெஸ்':'yes','நோ':'no','சேவ்':'save','கேன்சல்':'cancel',
    'मंथ':'month','मन्थ':'month','नेक्स्ट':'next','विजिट':'visit','विज़िट':'visit',
    'मंडे':'monday','ट्यूज़डे':'tuesday','ट्यूजडे':'tuesday','ट्यूसडे':'tuesday','वेडनेसडे':'wednesday','वेनसडे':'wednesday','वेडनसडे':'wednesday',
    'थर्सडे':'thursday','फ्राइडे':'friday','फ्रायडे':'friday','सैटरडे':'saturday','सेटरडे':'saturday','संडे':'sunday',
    'टुमॉरो':'tomorrow','टुमारो':'tomorrow','डे':'day','डेज़':'days','डेज':'days','वीक':'week','वीक्स':'weeks','ओल्ड':'old',
    'बेबी':'baby','वेट':'weight','चेक':'check','ब्लीडिंग':'bleeding','फीवर':'fever','हेडेक':'headache',
    'टैबलेट्स':'tablets','टेबलेट':'tablet','टैबलेट':'tablet','टेबलेट्स':'tablets','आयरन':'iron','गिवन':'given','बाय':'by',
    'सेवंथ':'seventh','सेवन':'seven','एटथ':'eighth','फिफ्थ':'fifth','सिक्स्थ':'sixth','नाइंथ':'ninth','फोर्थ':'fourth','थर्ड':'third',
    'प्रेग्नेंट':'pregnant','यस':'yes','नो':'no','सेव':'save','कैंसल':'cancel',
  };

  function normalize(text) {
    const t = String(text || '')
      .replace(/[௦-௯]/g, (c) => String(c.charCodeAt(0) - 0x0BE6)) // Tamil digits
      .replace(/[०-९]/g, (c) => String(c.charCodeAt(0) - 0x0966)) // Devanagari digits
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
    // Whole-token loanword replacement (never substrings: "டேப்லட்ஸ்" contains "டே"),
    // keeping any trailing punctuation, e.g. "டியூஸ்டே." -> "tuesday."
    return t.split(' ').map((tok) => {
      const m = tok.match(/^(.*?)([.,!?;:]*)$/);
      return Object.prototype.hasOwnProperty.call(LOANWORDS, m[1]) ? LOANWORDS[m[1]] + m[2] : tok;
    }).join(' ');
  }

  function hasWord(t, words) {
    return words.some((w) => {
      if (/^[a-z0-9 ]+$/.test(w)) return new RegExp(`(^|[^a-z])${w.replace(/ /g, '\\s+')}([^a-z]|$)`).test(t);
      return t.includes(w);
    });
  }

  function levenshtein(a, b) {
    const m = a.length, n = b.length;
    if (!m) return n;
    if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[n];
  }
  function similarity(a, b) {
    if (!a || !b) return 0;
    return 1 - levenshtein(a, b) / Math.max(a.length, b.length);
  }

  // ---------- vocab ----------
  const ORDINALS = {
    first: 1, one: 1, second: 2, two: 2, third: 3, three: 3, fourth: 4, four: 4, fifth: 5, five: 5,
    sixth: 6, six: 6, seventh: 7, seven: 7, eighth: 8, eight: 8, ninth: 9, nine: 9, tenth: 10, ten: 10,
    // Hinglish
    pehla: 1, pahla: 1, dusra: 2, doosra: 2, teesra: 3, tisra: 3, chautha: 4, chotha: 4, paanchva: 5, panchva: 5, panchvan: 5,
    chhatha: 6, chatha: 6, chhata: 6, saatva: 7, satva: 7, saatvan: 7, aathva: 8, athva: 8, aathvan: 8, nauva: 9, nauvan: 9, nova: 9,
    // Tamil
    'முதல்': 1, 'முதலாவது': 1, 'இரண்டாவது': 2, 'ரெண்டாவது': 2, 'மூன்றாவது': 3, 'மூணாவது': 3,
    'நான்காவது': 4, 'நாலாவது': 4, 'ஐந்தாவது': 5, 'அஞ்சாவது': 5, 'ஆறாவது': 6, 'ஏழாவது': 7,
    'எட்டாவது': 8, 'ஒன்பதாவது': 9,
    // Tamil spoken "-ஆம்" form, e.g. "ஏழாம் மாதம்"
    'முதலாம்': 1, 'இரண்டாம்': 2, 'ரெண்டாம்': 2, 'மூன்றாம்': 3, 'மூணாம்': 3, 'நான்காம்': 4, 'நாலாம்': 4,
    'ஐந்தாம்': 5, 'அஞ்சாம்': 5, 'ஆறாம்': 6, 'ஏழாம்': 7, 'எட்டாம்': 8, 'ஒன்பதாம்': 9,
    // Hindi
    'पहला': 1, 'पहले': 1, 'दूसरा': 2, 'दूसरे': 2, 'तीसरा': 3, 'तीसरे': 3, 'चौथा': 4, 'चौथे': 4,
    'पांचवां': 5, 'पाँचवाँ': 5, 'पांचवा': 5, 'पाँचवें': 5, 'छठा': 6, 'छठे': 6, 'सातवां': 7, 'सातवाँ': 7,
    'सातवा': 7, 'सातवें': 7, 'आठवां': 8, 'आठवाँ': 8, 'आठवें': 8, 'नौवां': 9, 'नौवाँ': 9, 'नौवें': 9,
  };
  const NUMBER_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fourteen: 14, fifteen: 15, twenty: 20, thirty: 30 };

  const DAYS = {
    sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6,
    ravivar: 0, somvar: 1, mangalvar: 2, budhvar: 3, guruvar: 4, shukravar: 5, shanivar: 6,
    nyayiru: 0, gnayiru: 0, thingal: 1, sevvai: 2, budhan: 3, puthan: 3, vyazhan: 4, viyazhan: 4, velli: 5, sani: 6, shani: 6,
    'ஞாயிறு': 0, 'ஞாயிற்று': 0, 'திங்கள்': 1, 'திங்கட்': 1, 'செவ்வாய்': 2, 'புதன்': 3, 'வியாழன்': 4, 'வியாழக்': 4, 'வெள்ளி': 5, 'சனி': 6,
    'रविवार': 0, 'सोमवार': 1, 'मंगलवार': 2, 'बुधवार': 3, 'गुरुवार': 4, 'बृहस्पतिवार': 4, 'शुक्रवार': 5, 'शनिवार': 6,
  };
  const MONTHS = { jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3, may: 4, jun: 5, june: 5, jul: 6, july: 6, aug: 7, august: 7, sep: 8, sept: 8, september: 8, oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11 };

  const CHECKS = [
    { label: 'BP', words: ['bp', 'blood pressure', 'பிபி', 'ரத்த அழுத்தம்', 'बीपी', 'ब्लड प्रेशर'] },
    { label: 'Weight', words: ['weight', 'weighed', 'edai', 'எடை', 'वजन', 'वज़न'] },
    { label: 'Hb', words: ['hb', 'hemoglobin', 'haemoglobin', 'ஹீமோகுளோபின்', 'हीमोग्लोबिन'] },
    { label: 'Urine test', words: ['urine', 'சிறுநீர்', 'पेशाब', 'यूरिन'] },
    { label: 'Temperature', words: ['temperature', 'வெப்பநிலை', 'तापमान'] },
  ];
  const MEDICINES = [
    { label: 'Iron (IFA) tablets', words: ['iron', 'ifa', 'இரும்பு', 'அயன்', 'आयरन'] },
    { label: 'Folic acid', words: ['folic', 'ஃபோலிக்', 'फोलिक'] },
    { label: 'Calcium', words: ['calcium', 'கால்சியம்', 'कैल्शियम'] },
    { label: 'TT/Td injection', words: ['tt', 'td', 'tetanus', 'டிடி', 'टीटी'] },
    { label: 'BCG vaccine', words: ['bcg'] },
    { label: 'Polio (OPV)', words: ['opv', 'polio', 'போலியோ', 'पोलियो'] },
    { label: 'Pentavalent vaccine', words: ['pentavalent', 'penta'] },
    { label: 'Measles/MR vaccine', words: ['measles', 'mr vaccine', 'தட்டம்மை', 'खसरा'] },
    { label: 'Rotavirus vaccine', words: ['rota', 'rotavirus'] },
    { label: 'Vitamin A', words: ['vitamin a'] },
    { label: 'ORS', words: ['ors'] },
  ];
  const DANGER = [
    { label: 'Bleeding', words: ['bleeding', 'blood loss', 'ரத்தப்போக்கு', 'இரத்தப்போக்கு', 'ரத்தம் போகுது', 'खून बह', 'रक्तस्राव', 'ब्लीडिंग'] },
    { label: 'Fits / convulsions', words: ['fits', 'fit', 'convulsion', 'convulsions', 'seizure', 'வலிப்பு', 'दौरा', 'दौरे', 'झटके'] },
    { label: 'Fever', words: ['high fever', 'fever', 'அதிக காய்ச்சல்', 'காய்ச்சல்', 'तेज बुखार', 'बुखार'] },
    { label: 'Severe headache', words: ['severe headache', 'headache', 'கடுமையான தலைவலி', 'தலைவலி','तेज सिरदर्द', 'सिरदर्द'] },
    { label: 'Blurred vision', words: ['blurred vision', 'blurry vision', 'கண் மங்கல்', 'धुंधला'] },
    { label: 'Swelling', words: ['swelling', 'swollen', 'வீக்கம்', 'सूजन'] },
    { label: 'Baby not feeding', words: ['not feeding', 'not drinking milk', 'not taking milk', 'பால் குடிக்கவில்லை', 'பால் குடிக்கல', 'दूध नहीं पी'] },
    { label: 'Breathing difficulty', words: ['breathing difficulty', 'difficulty breathing', 'fast breathing', 'மூச்சு திணறல்', 'सांस लेने में', 'सांस फूल'] },
    { label: 'Less baby movement', words: ['baby not moving', 'less movement', 'no movement', 'அசைவு இல்லை', 'हलचल नहीं', 'हलचल कम'] },
    { label: 'Unconscious', words: ['unconscious', 'fainted', 'மயக்கம்', 'बेहोश'] },
  ];
  const NEGATIONS_BEFORE = /(^|[^a-z])(no|without|denies|denied)\s+$/;
  // Allows filler words between the symptom and the negation, e.g. "காய்ச்சல் எதுவும் இல்லை", "बुखार कोई नहीं"
  const NEGATIONS_AFTER = /^\s*(?:(?:எதுவும்|ஏதும்|ஏதுவும்|ஒன்றும்|எதும்|கூட|कोई|कुछ|भी|बिल्कुल|any|at all|is)\s*)*(இல்லை|இல்ல|नहीं|नही|nahi|illa|illai|none)/;
  const BABY_CONTEXT = /குழந்தை|பாப்பா|baby|बच्चा|बच्ची|बच्चे|शिशु/;

  const YES = ['yes', 'yeah', 'yep', 'correct', 'right', 'ok', 'okay', 'save', 'save it', 'confirm', 'seri', 'sari', 'sariyana', 'aama', 'aamam', 'haan', 'ha', 'han', 'theek', 'thik', 'sahi', 'சரி', 'ஆமா', 'ஆம்', 'ஓகே', 'சேமி', 'हाँ', 'हां', 'ठीक', 'सही', 'ओके', 'सेव'];
  const NO = ['no', 'nope', 'wrong', 'change', 'not correct', 'illa', 'illai', 'venam', 'vendam', 'nahi', 'nahin', 'galat', 'இல்லை', 'இல்ல', 'வேண்டாம்', 'தப்பு', 'नहीं', 'नही', 'ना', 'गलत'];
  const CANCEL = ['cancel', 'stop', 'discard', 'ரத்து', 'रद्द', 'कैंसिल'];

  const STOPWORDS = new Set(['the', 'a', 'an', 'is', 'was', 'and', 'visit', 'next', 'today', 'for', 'to', 'of', 'in', 'on', 'at', 'baby', 'mother', 'i', 'did', 'went', 'checked', 'check', 'given', 'month', 'pregnant', 'bp', 'ku', 'ki', 'ka', 'ko', 'ne', 'hai', 'please', 'okay', 'ok', 'yes', 'no', 'new', 'patient', 'house', 'home', 'not', 'she', 'he', 'her', 'his', 'has', 'had', 'with', 'and', 'also', 'very', 'high', 'low', 'severe', 'little', 'today', 'yesterday', 'went', 'saw', 'met', 'name',
    // Tamil / Hindi filler words that are never a patient name
    'குழந்தை', 'இன்று', 'இன்னைக்கு', 'நாளை', 'நேற்று', 'अगली', 'आज', 'कल', 'बच्चा', 'बच्ची', 'बच्चे',
    'நாள்', 'நாட்கள்', 'வாரம்', 'மாதம்', 'मास', 'दिन', 'हफ्ते', 'हफ्ता', 'महीना', 'महीने',
    'months', 'days', 'weeks', 'years', 'old', 'week', 'day', 'year', 'புதிய', 'புது', 'நோயாளி', 'மாசம்', 'नई', 'नया', 'मरीज़', 'मरीज', 'को', 'का', 'की', 'है']);

  // ---------- extractors ----------
  function parseMonth(t) {
    let m = t.match(/(\d{1,2})\s*(?:st|nd|rd|th)?\s*(?:month|mahina|mahine|maasam|masam|madham)/);
    if (!m) m = t.match(/month\s*(\d{1,2})(?!\s*(?:old|s old))/);
    if (!m) {
      const latin = Object.keys(ORDINALS).filter((k) => /^[a-z]+$/.test(k)).join('|');
      const w = t.match(new RegExp(`(?:^|[^a-z])(${latin})\\s+(?:month|mahina|mahine|maasam|masam)(?!s?\\s*old)`));
      if (w && ORDINALS[w[1]] <= 9) return ORDINALS[w[1]];
    }
    if (!m) m = t.match(/(\d{1,2})\s*(?:வது|ஆவது|ஆம்)?\s*மா(?:த|ச)/);
    if (!m) m = t.match(/(\d{1,2})\s*(?:वां|वाँ|वें|वा)?\s*(?:महीन|माह)/);
    if (m) {
      // ignore "5 months old" / "7 மாசம் குழந்தை" / "7 महीने का" (that is a baby's age, not pregnancy month)
      const after = t.slice(t.indexOf(m[0]) + m[0].length, t.indexOf(m[0]) + m[0].length + 14);
      if (/^\s*old/.test(after) || /s\s*old/.test(m[0] + after)) return null;
      if (/^\S*\s*(குழந்தை|ஆன|का|की|के)(\s|$)/.test(after)) return null;
      const n = Number(m[1]);
      return n >= 1 && n <= 9 ? n : null;
    }
    for (const [word, n] of Object.entries(ORDINALS)) {
      if (/^[a-z]+$/.test(word)) continue;
      if (t.includes(word) && (t.includes('மாத') || t.includes('மாச') || t.includes('महीन') || t.includes('माह'))) return n <= 9 ? n : null;
    }
    return null;
  }

  function parseBabyAge(t) {
    // Drop next-visit phrases first, so "next visit in 2 weeks" is not read as the baby's age.
    t = t.replace(/(?:in|after)\s+(?:\d{1,2}|[a-z]+)\s+(?:days?|weeks?)/g, ' ')
      .replace(/(?:\d{1,2}|[a-z]+)\s+(?:days?|weeks?)\s+(?:later|after)/g, ' ')
      .replace(/\d{1,2}\s*(?:நாட்கள்|நாள்|வாரங்கள்|வாரம்)\s*(?:கழித்து|கழிச்சு|கழிந்து|பிறகு)/g, ' ')
      .replace(/\d{1,2}\s*(?:दिन|हफ्ते|हफ़्ते)\s*(?:बाद|में)/g, ' ');
    const m = t.match(/(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fourteen|fifteen|twenty|thirty)\s*(days?|weeks?|months?|years?)\s*(?:old)?/);
    if (!m) {
      // Days/weeks are always a baby's age; months/years only next to a baby word ("7 மாசம் குழந்தை", "7 महीने का")
      const baby = BABY_CONTEXT.test(t);
      const ta = t.match(/(\d{1,2})\s*(நாட்கள்|நாள்|வாரங்கள்|வாரம்|மாதங்கள்|மாசம்|மாதம்)(?:\s*(குழந்தை|ஆன))?/);
      if (ta && (/நா|வார/.test(ta[2]) || ta[3] || baby)) {
        return `${ta[1]} ${/நா/.test(ta[2]) ? 'days' : /வார/.test(ta[2]) ? 'weeks' : 'months'}`;
      }
      const hi = t.match(/(\d{1,2})\s*(दिन|हफ्ते|हफ़्ते|हफ्ता|महीने|महीना|साल)(?:\s*(का|की|के))?/);
      if (hi && (/दिन|हफ/.test(hi[2]) || hi[3] || baby)) {
        return `${hi[1]} ${/दिन/.test(hi[2]) ? 'days' : /हफ/.test(hi[2]) ? 'weeks' : /साल/.test(hi[2]) ? 'years' : 'months'}`;
      }
      return null;
    }
    // only count months/years as baby age if "old" is said, to avoid clashing with pregnancy month
    if (/month|year/.test(m[2]) && !/old/.test(m[0])) return null;
    const n = /^\d+$/.test(m[1]) ? Number(m[1]) : NUMBER_WORDS[m[1]];
    let unit = m[2];
    if (!unit.endsWith('s') && n !== 1) unit += 's';
    return `${n} ${unit}`;
  }

  function parseBP(t) {
    const m = t.match(/(\d{2,3})\s*(?:\/|by|over|upon|bai|बाई|பை|बटा)\s*(\d{2,3})/);
    if (!m) return null;
    const s = Number(m[1]), d = Number(m[2]);
    if (s < 70 || s > 230 || d < 40 || d > 150) return null;
    return `${s}/${d}`;
  }

  function collect(t, list) {
    return list.filter((item) => hasWord(t, item.words)).map((item) => item.label);
  }

  function parseDanger(t) {
    const found = [];
    for (const item of DANGER) {
      for (const w of item.words) {
        const isLatin = /^[a-z ]+$/.test(w);
        const re = isLatin ? new RegExp(`(^|[^a-z])${w.replace(/ /g, '\\s+')}([^a-z]|$)`, 'g') : null;
        let idx = -1;
        if (re) { const mm = re.exec(t); if (mm) idx = mm.index + mm[1].length; } else idx = t.indexOf(w);
        if (idx < 0) continue;
        const before = t.slice(Math.max(0, idx - 12), idx);
        const after = t.slice(idx + w.length, idx + w.length + 30);
        if (NEGATIONS_BEFORE.test(before) || NEGATIONS_AFTER.test(after)) continue;
        if (!found.includes(item.label)) found.push(item.label);
        break;
      }
    }
    return found;
  }

  function nextWeekday(today, dayIdx) {
    let diff = (dayIdx - today.getDay() + 7) % 7;
    if (diff === 0) diff = 7;
    return addDays(today, diff);
  }

  function parseDateFrom(t, today) {
    if (/day after tomorrow|parso|परसों|நாளை மறுநாள்|நாளன்னைக்கு/.test(t)) return ymd(addDays(today, 2));
    if (/(^|[^a-z])(tomorrow|next day|naalai|naale|nalaiku|kal)([^a-z]|$)|நாளை|நாளைக்கு|(^|\s)कल(?=$|[\s,.;:!?।])/.test(t)) return ymd(addDays(today, 1));
    let m = t.match(/(?:in|after)\s+(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|fourteen|fifteen|twenty|thirty)\s+(day|days|week|weeks)/)
      || t.match(/(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|fourteen|fifteen)\s+(day|days|week|weeks)\s+(?:later|after)/);
    if (m) {
      const n = /^\d+$/.test(m[1]) ? Number(m[1]) : NUMBER_WORDS[m[1]];
      return ymd(addDays(today, /week/.test(m[2]) ? n * 7 : n));
    }
    m = t.match(/(\d{1,2})\s*(நாள்|நாட்கள்|दिन)\s*(கழித்து|கழிச்சு|बाद)/);
    if (m) return ymd(addDays(today, Number(m[1])));
    if (/next week|one week|a week|அடுத்த வாரம்|ஒரு வாரம்|अगले हफ्ते|अगले हफ़्ते|एक हफ्ते/.test(t)) return ymd(addDays(today, 7));
    // explicit dates: "5th december", "december 5", "5/12"
    m = t.match(/(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)/)
      || null;
    if (m) return explicitDate(today, Number(m[1]), MONTHS[m[2]]);
    m = t.match(/(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?/);
    if (m) return explicitDate(today, Number(m[2]), MONTHS[m[1]]);
    m = t.match(/(?:^|\s)(\d{1,2})\/(\d{1,2})(?=[\s.,;!?]|$)/);
    if (m && !parseBP(t.slice(m.index, m.index + m[0].length + 1))) return explicitDate(today, Number(m[1]), Number(m[2]) - 1);
    for (const [word, idx] of Object.entries(DAYS)) {
      if (hasWord(t, [word])) return ymd(nextWeekday(today, idx));
    }
    return null;
  }

  function explicitDate(today, day, monthIdx) {
    if (monthIdx === undefined || monthIdx < 0 || monthIdx > 11 || day < 1 || day > 31) return null;
    let d = new Date(today.getFullYear(), monthIdx, day);
    if (d < addDays(today, 0)) d = new Date(today.getFullYear() + 1, monthIdx, day);
    return ymd(d);
  }

  function parseNextVisit(t, today) {
    const trigger = t.search(/next visit|next check|next checkup|come again|revisit|visit again|follow ?up|agli visit|agla visit|अगली|அடுத்த வருகை|அடுத்த விசிட்|மறுபடி/);
    if (trigger >= 0) {
      const d = parseDateFrom(t.slice(trigger), today);
      if (d) return d;
    }
    return parseDateFrom(t, today);
  }

  // ---------- names ----------
  function tokens(t) {
    return t.split(/[\s,.;:!?'"()\-]+/).filter(Boolean);
  }

  /** Match the spoken text against known beneficiaries.
   * Returns { status: 'match'|'ambiguous'|'new'|'none', beneficiary?, candidates?, name? } */
  function matchName(text, beneficiaries) {
    const t = normalize(text);
    const toks = tokens(t);
    const scored = [];
    for (const b of beneficiaries || []) {
      const parts = normalize(b.name).split(' ');
      const first = parts[0];
      const keys = [first, ...(b.aliases || []).map(normalize)];
      let best = 0;
      // Skip filler and keyword tokens: "महीना" (month) is 0.8 similar to "मीना" (Meena)
      for (const tok of toks) {
        if (STOPWORDS.has(tok) || isKeyword(tok) || /^\d/.test(tok)) continue;
        for (const k of keys) {
          let sc = similarity(tok, k);
          // A different first letter is a different name ("Reena" / "Meena"), unless it is very close
          if (sc < 1 && tok[0] !== k[0] && sc < 0.85) sc = 0;
          // Name with a case suffix: "மீனாவுக்கு", "पूजा को" is split already, "meenaku"
          if (k.length >= 3 && tok.length > k.length && tok.startsWith(k)) sc = Math.max(sc, 0.9);
          best = Math.max(best, sc);
        }
      }
      // surname initial / full-name bonus, e.g. "Priya K" or "Priya Kumar"
      let bonus = 0;
      if (best >= 0.75 && parts.length > 1) {
        const surname = parts[parts.length - 1];
        const idx = toks.findIndex((tok) => keys.some((k) => similarity(tok, k) === best));
        const nextTok = idx >= 0 ? toks[idx + 1] : null;
        if (nextTok && (nextTok === surname || (surname.length === 1 && nextTok === surname) || (nextTok.length >= 3 && similarity(nextTok, surname) > 0.7) || (nextTok.length === 1 && surname.startsWith(nextTok)))) bonus = 0.2;
        if (t.includes(normalize(b.name))) bonus = 0.25;
      }
      if (best >= 0.75) scored.push({ b, score: best + bonus, base: best });
    }
    scored.sort((x, y) => y.score - x.score);
    if (scored.length) {
      const top = scored[0];
      const close = scored.filter((s) => top.score - s.score < 0.1);
      if (close.length > 1) return { status: 'ambiguous', candidates: close.slice(0, 3).map((s) => s.b) };
      return { status: 'match', beneficiary: top.b };
    }
    // Guess a new name: first meaningful alphabetic word
    for (const tok of toks) {
      if (STOPWORDS.has(tok) || /^\d/.test(tok) || isKeyword(tok)) continue;
      if (/^[a-z]{3,}$/.test(tok)) return { status: 'new', name: capitalize(tok) };
      if (/^[஀-௿ऀ-ॿ]{2,}$/.test(tok)) return { status: 'new', name: tok };
    }
    return { status: 'none' };
  }

  function isKeyword(tok) {
    const all = [...CHECKS, ...MEDICINES, ...DANGER].flatMap((x) => x.words);
    return all.includes(tok) || tok in DAYS || tok in ORDINALS || tok in MONTHS || YES.includes(tok) || NO.includes(tok)
      || /^(who|what|when|where|how|make|show|report|due|tablet|tablets|given|seventh|month|today|tomorrow|vaccine)$/.test(tok);
  }
  function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // ---------- intents ----------
  function detectIntent(t) {
    if (/report|रिपोर्ट|अहवाल|அறிக்கை|ரிப்போர்ட்/.test(t)) return 'report';
    if (/last visit|last time|when did i|kadaisi|கடைசியா|கடைசி வருகை|आखिरी|पिछली बार|पिछली विज़िट|पिछली विजिट/.test(t)) return 'last_visit';
    if (/(who|what).{0,20}(due|today)|due today|today'?s visits|visits today|inniki yaar|innaiku yaar|(இன்று|இன்னைக்கு|இன்றைக்கு|இன்னிக்கு)\s*(யார்|யாரு|யாருக்கு)|aaj kis|आज किस|आज कौन/.test(t)) return 'due_today';
    return 'log_visit';
  }

  // ---------- public API ----------
  /** Parse a full utterance into a record (same shape as the AI endpoint returns). */
  function parse(text, opts) {
    const today = (opts && opts.today) || new Date();
    const t = normalize(text);
    const intent = detectIntent(t);
    let month = parseMonth(t);
    const babyAge = parseBabyAge(t);
    // "குழந்தை 7 மாசம்" is a 7-month-old baby, not the 7th month of pregnancy
    if (month && babyAge && /month/.test(babyAge) && BABY_CONTEXT.test(t) && !/pregnan|கர்ப்ப|गर्भ/.test(t)) month = null;
    let category = null;
    if (month || /pregnan|garbh|கர்ப்ப|गर्भ|प्रेग्नें|அம்மா.*மாத/.test(t)) category = 'pregnant';
    else if (babyAge) category = /day|week/.test(babyAge) || /^1 month/.test(babyAge) ? 'newborn' : 'child';
    else if (/newborn|new born|baby|kuzhandhai|kulandhai|bachcha|bacha|பச்சிளம்|குழந்தை|बच्चा|बच्ची|शिशु|नवजात/.test(t)) category = 'newborn';
    else if (/child|kid|vaccin|immuni|தடுப்பூசி|टीका/.test(t)) category = 'child';

    const checks = collect(t, CHECKS);
    const bp = parseBP(t);
    if (bp && !checks.includes('BP')) checks.unshift('BP');

    return {
      intent,
      name: null, // resolved by matchName() against the beneficiary list
      category,
      pregnancy_month: month,
      baby_age: babyAge,
      checks,
      bp,
      medicines: collect(t, MEDICINES),
      notes: null,
      next_visit_date: parseNextVisit(t, today),
      danger_signs: parseDanger(t),
    };
  }

  function isYes(text) {
    const t = normalize(text);
    if (isNo(text)) return false;
    return hasWord(t, YES);
  }
  function isNo(text) {
    const t = normalize(text);
    return hasWord(t, NO);
  }
  function isCancel(text) { return hasWord(normalize(text), CANCEL); }

  const api = { parse, matchName, isYes, isNo, isCancel, normalize, ymd, addDays, parseNextVisit, similarity };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SaathiParser = api;
})(typeof window !== 'undefined' ? window : globalThis);
