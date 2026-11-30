/* Saathi Voice — voice logbook for ASHA workers.
 * Core flow: speak a visit -> structured card -> app reads it back -> "yes" saves / voice correction.
 */
(function () {
  'use strict';
  const P = window.SaathiParser;
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  // ---------------------------------------------------------------- i18n
  const UI = {
    en: {
      urgentTitle: 'This may be urgent', callPhc: 'Call PHC', homeHint: 'Tap the mic and speak after a visit.', speak: 'Speak',
      listening: 'Listening…', typeInstead: 'No mic? Type the sentence instead', todaysVisits: "Today's visits", beneficiaries: 'Beneficiaries',
      report: 'Report', settings: 'Settings', checkVisit: 'Check this visit', fName: 'Name', fCategory: 'Category', fMonth: 'Pregnancy month',
      fBabyAge: 'Baby age', fBP: 'BP', fNext: 'Next visit', fChecks: 'Checks done', fMeds: 'Medicines given', fNotes: 'Notes',
      fDanger: 'Danger signs', newBeneficiary: 'New beneficiary', save: 'Save', correctByVoice: 'Correct by voice', cancel: 'Cancel',
      confirmHint: 'Say “yes” to save, or say what to change — e.g. “No, next visit Wednesday”.', back: 'Back', monthlyReport: 'Monthly report',
      exportPdf: 'Save as PDF', yourName: 'Your name', phcNumber: 'PHC / ANM phone number', autoListen: 'Listen for “yes / no” automatically after reading back',
      tapToStop: 'Tap to stop', pillDue: 'Due today', pillOverdue: 'Overdue', pillVisited: 'Visited', pillNext: 'Next',
      month: 'Month', pregnant: 'Pregnant', newborn: 'Newborn', child: 'Child', visitHistory: 'Visit history', noVisits: 'No visits yet.',
      date: 'Date', details: 'Details', name: 'Name', type: 'Type', flags: 'Flags', totalVisits: 'Total visits', pregVisits: 'Pregnancy visits',
      newbornVisits: 'Newborn visits', childVisits: 'Child visits', overdueFollow: 'Overdue follow-ups', dangerVisits: 'Visits with danger signs (referred)',
      overdueLbl: 'Overdue', due7: 'Due in next 7 days', none: 'None', noVisitsMonth: 'No visits this month yet.',
    },
    ta: {
      urgentTitle: 'இது அவசரமாக இருக்கலாம்', callPhc: 'PHC-ஐ அழைக்கவும்', homeHint: 'வருகைக்குப் பிறகு மைக்கை தொட்டு பேசுங்கள்.', speak: 'பேசுங்கள்',
      listening: 'கேட்கிறேன்…', typeInstead: 'மைக் இல்லையா? இங்கே டைப் செய்யுங்கள்', todaysVisits: 'இன்றைய வருகைகள்', beneficiaries: 'பயனாளிகள்',
      report: 'அறிக்கை', settings: 'அமைப்புகள்', checkVisit: 'இந்த வருகையை சரிபாருங்கள்', fName: 'பெயர்', fCategory: 'வகை', fMonth: 'கர்ப்ப மாதம்',
      fBabyAge: 'குழந்தை வயது', fBP: 'பிபி', fNext: 'அடுத்த வருகை', fChecks: 'செய்த பரிசோதனைகள்', fMeds: 'கொடுத்த மருந்துகள்', fNotes: 'குறிப்புகள்',
      fDanger: 'ஆபத்து அறிகுறிகள்', newBeneficiary: 'புதிய பயனாளி', save: 'சேமி', correctByVoice: 'குரலில் திருத்து', cancel: 'ரத்து',
      confirmHint: 'சேமிக்க “சரி” என்று சொல்லுங்கள், அல்லது என்ன மாற்ற வேண்டும் என்று சொல்லுங்கள்.', back: 'பின்', monthlyReport: 'மாத அறிக்கை',
      exportPdf: 'PDF ஆக சேமி', yourName: 'உங்கள் பெயர்', phcNumber: 'PHC / ANM தொலைபேசி எண்', autoListen: 'படித்த பின் “சரி / இல்லை” தானாக கேட்கவும்',
      tapToStop: 'நிறுத்த தொடவும்', pillDue: 'இன்று', pillOverdue: 'தாமதம்', pillVisited: 'பார்த்தாச்சு', pillNext: 'அடுத்து',
      month: 'மாதம்', pregnant: 'கர்ப்பிணி', newborn: 'பச்சிளம் குழந்தை', child: 'குழந்தை', visitHistory: 'வருகை வரலாறு', noVisits: 'இன்னும் வருகைகள் இல்லை.',
      date: 'தேதி', details: 'விவரம்', name: 'பெயர்', type: 'வகை', flags: 'எச்சரிக்கை', totalVisits: 'மொத்த வருகைகள்', pregVisits: 'கர்ப்ப வருகைகள்',
      newbornVisits: 'பச்சிளம் குழந்தை வருகைகள்', childVisits: 'குழந்தை வருகைகள்', overdueFollow: 'தாமதமான வருகைகள்', dangerVisits: 'ஆபத்து அறிகுறி வருகைகள் (பரிந்துரைக்கப்பட்டது)',
      overdueLbl: 'தாமதம்', due7: 'அடுத்த 7 நாட்களில்', none: 'இல்லை', noVisitsMonth: 'இந்த மாதம் இன்னும் வருகைகள் இல்லை.',
    },
    hi: {
      urgentTitle: 'यह ज़रूरी हो सकता है', callPhc: 'PHC को कॉल करें', homeHint: 'विज़िट के बाद माइक दबाकर बोलिए।', speak: 'बोलिए',
      listening: 'सुन रहे हैं…', typeInstead: 'माइक नहीं है? यहाँ टाइप करें', todaysVisits: 'आज की विज़िट', beneficiaries: 'लाभार्थी',
      report: 'रिपोर्ट', settings: 'सेटिंग्स', checkVisit: 'इस विज़िट को जाँचें', fName: 'नाम', fCategory: 'श्रेणी', fMonth: 'गर्भ का महीना',
      fBabyAge: 'बच्चे की उम्र', fBP: 'बीपी', fNext: 'अगली विज़िट', fChecks: 'की गई जाँच', fMeds: 'दी गई दवाइयाँ', fNotes: 'नोट्स',
      fDanger: 'खतरे के लक्षण', newBeneficiary: 'नया लाभार्थी', save: 'सेव करें', correctByVoice: 'बोलकर सुधारें', cancel: 'रद्द करें',
      confirmHint: 'सेव करने के लिए “हाँ” बोलिए, या बताइए क्या बदलना है।', back: 'वापस', monthlyReport: 'मासिक रिपोर्ट',
      exportPdf: 'PDF सेव करें', yourName: 'आपका नाम', phcNumber: 'PHC / ANM फ़ोन नंबर', autoListen: 'पढ़ने के बाद “हाँ / नहीं” अपने आप सुनें',
      tapToStop: 'रोकने के लिए दबाएँ', pillDue: 'आज', pillOverdue: 'बकाया', pillVisited: 'हो गई', pillNext: 'अगली',
      month: 'महीना', pregnant: 'गर्भवती', newborn: 'नवजात', child: 'बच्चा', visitHistory: 'विज़िट इतिहास', noVisits: 'अभी कोई विज़िट नहीं।',
      date: 'तारीख़', details: 'विवरण', name: 'नाम', type: 'प्रकार', flags: 'चेतावनी', totalVisits: 'कुल विज़िट', pregVisits: 'गर्भावस्था विज़िट',
      newbornVisits: 'नवजात विज़िट', childVisits: 'बच्चों की विज़िट', overdueFollow: 'बकाया फ़ॉलो-अप', dangerVisits: 'खतरे के लक्षण वाली विज़िट (रेफ़र)',
      overdueLbl: 'बकाया', due7: 'अगले 7 दिनों में', none: 'कोई नहीं', noVisitsMonth: 'इस महीने अभी कोई विज़िट नहीं।',
    },
  };

  const SAY = {
    en: {
      greeting: 'Hello {name}. {n} visits due today.', greetingFirst: ' {x} is first.', dueNone: 'No visits due today.',
      dueList: '{n} visits due today: {names}.', askSave: 'Shall I save?', saved: 'Saved.',
      noisy: "It's noisy. Please say that again, closer to the phone.",
      notUnderstood: "Sorry, I didn't understand. You can say a visit like: Meena, seventh month, next visit Tuesday.",
      askDate: "I didn't catch the next visit date. When is the next visit?", dateNotCaught: "I still didn't catch the date. Please tap to choose it.",
      urgent: 'This may be urgent. Please contact your ANM or the nearest PHC now.', whichName: '{opts}?', or: ' or ',
      whatChange: 'What should I change?', cancelled: 'Cancelled.', reportReady: "This month's report is ready. {n} visits so far.",
      lastVisit: 'Last visit to {name} was on {date}. Next visit {next}.', lastVisitNone: 'No visits recorded for {name} yet.',
      whoQ: 'Whose visit? Please say the name.', tapInstead: "I couldn't hear clearly. I've opened the form — you can tap to fill it.",
      unsupported: 'Voice input needs Chrome or Edge. You can type below.', micDenied: 'Microphone permission is blocked. Allow it in the browser address bar, or type below.',
      network: 'The speech service could not be reached (it needs internet). You can type below.', tapName: 'Tap the right name.',
      notSet: 'not set',
    },
    ta: {
      greeting: 'வணக்கம் {name}. இன்று {n} வருகைகள் உள்ளன.', greetingFirst: ' முதலில் {x}.', dueNone: 'இன்று வருகைகள் எதுவும் இல்லை.',
      dueList: 'இன்று {n} வருகைகள்: {names}.', askSave: 'சேமிக்கவா?', saved: 'சேமிக்கப்பட்டது.',
      noisy: 'சத்தமாக இருக்கிறது. தயவுசெய்து போனுக்கு அருகில் மீண்டும் சொல்லுங்கள்.',
      notUnderstood: 'மன்னிக்கவும், புரியவில்லை. உதாரணமாக இப்படி சொல்லுங்கள்: மீனா, ஏழாவது மாதம், அடுத்த வருகை செவ்வாய்.',
      askDate: 'அடுத்த வருகை தேதி கேட்கவில்லை. அடுத்த வருகை எப்போது?', dateNotCaught: 'தேதி இன்னும் கேட்கவில்லை. தொட்டு தேர்வு செய்யுங்கள்.',
      urgent: 'இது அவசரமாக இருக்கலாம். உடனே உங்கள் ANM அல்லது அருகிலுள்ள PHC-ஐ தொடர்பு கொள்ளுங்கள்.', whichName: '{opts}?', or: ' அல்லது ',
      whatChange: 'என்ன மாற்ற வேண்டும்?', cancelled: 'ரத்து செய்யப்பட்டது.', reportReady: 'இந்த மாத அறிக்கை தயார். இதுவரை {n} வருகைகள்.',
      lastVisit: '{name} கடைசி வருகை {date}. அடுத்த வருகை {next}.', lastVisitNone: '{name} க்கு இன்னும் வருகை பதிவு இல்லை.',
      whoQ: 'யாருடைய வருகை? பெயரைச் சொல்லுங்கள்.', tapInstead: 'சரியாக கேட்கவில்லை. படிவத்தை திறந்துள்ளேன் — தொட்டு நிரப்பலாம்.',
      unsupported: 'குரல் உள்ளீட்டுக்கு Chrome அல்லது Edge தேவை. கீழே டைப் செய்யலாம்.', micDenied: 'மைக் அனுமதி தடுக்கப்பட்டுள்ளது. பிரவுசரில் அனுமதியுங்கள், அல்லது டைப் செய்யுங்கள்.',
      network: 'பேச்சு சேவையை அடைய முடியவில்லை (இணையம் தேவை). கீழே டைப் செய்யலாம்.', tapName: 'சரியான பெயரைத் தொடவும்.',
      notSet: 'இல்லை',
    },
    hi: {
      greeting: 'नमस्ते {name}. आज {n} विज़िट बाकी हैं।', greetingFirst: ' पहले {x}.', dueNone: 'आज कोई विज़िट बाकी नहीं है।',
      dueList: 'आज {n} विज़िट: {names}.', askSave: 'सेव करूँ?', saved: 'सेव हो गया।',
      noisy: 'बहुत शोर है। कृपया फ़ोन के पास आकर फिर से बोलिए।',
      notUnderstood: 'माफ़ कीजिए, समझ नहीं आया। ऐसे बोलिए: मीना, सातवाँ महीना, अगली विज़िट मंगलवार।',
      askDate: 'अगली विज़िट की तारीख़ सुनाई नहीं दी। अगली विज़िट कब है?', dateNotCaught: 'तारीख़ अभी भी समझ नहीं आई। कृपया छूकर चुनिए।',
      urgent: 'यह ज़रूरी हो सकता है। कृपया तुरंत अपनी ANM या नज़दीकी PHC से संपर्क करें।', whichName: '{opts}?', or: ' या ',
      whatChange: 'क्या बदलना है?', cancelled: 'रद्द कर दिया।', reportReady: 'इस महीने की रिपोर्ट तैयार है। अब तक {n} विज़िट।',
      lastVisit: '{name} की आखिरी विज़िट {date} को थी। अगली विज़िट {next}.', lastVisitNone: '{name} की अभी कोई विज़िट दर्ज नहीं है।',
      whoQ: 'किसकी विज़िट? कृपया नाम बोलिए।', tapInstead: 'ठीक से सुनाई नहीं दिया। फ़ॉर्म खोल दिया है — छूकर भर सकते हैं।',
      unsupported: 'बोलकर इनपुट के लिए Chrome या Edge चाहिए। नीचे टाइप कर सकते हैं।', micDenied: 'माइक की अनुमति बंद है। ब्राउज़र में अनुमति दें, या नीचे टाइप करें।',
      network: 'स्पीच सेवा तक नहीं पहुँच पाए (इंटरनेट चाहिए)। नीचे टाइप कर सकते हैं।', tapName: 'सही नाम पर दबाएँ।',
      notSet: 'तय नहीं',
    },
  };

  // ---------------------------------------------------------------- storage
  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable: keep in memory */ }
    },
  };

  const today = () => new Date();
  const todayStr = () => P.ymd(today());
  const dayOffset = (n) => P.ymd(P.addDays(today(), n));

  function seedBeneficiaries() {
    const v = (days, extra) => ({ id: 'v' + Math.random().toString(36).slice(2, 9), date: dayOffset(days), checks: [], medicines: [], danger_signs: [], ...extra });
    // Demo data for the prototype: 2 Tamil, 2 Hindi and 2 English speaking families,
    // each with a full visit history whose transcripts are in that family's language.
    return [
      // ---- Tamil
      { id: 'b1', lang: 'ta', name: 'Meena S', aliases: ['மீனா', 'मीना'], category: 'pregnant', pregnancyMonth: 6, babyAge: null, nextVisit: dayOffset(0),
        visits: [
          v(-45, { category: 'pregnant', pregnancy_month: 5, checks: ['BP', 'Weight'], bp: '116/76', medicines: ['Iron (IFA) tablets', 'Folic acid'], next_visit_date: dayOffset(-15),
            transcript: 'மீனா ஐந்தாவது மாதம் பிபி 116 பை 76 எடை பார்த்தேன் இரும்பு மாத்திரை ஃபோலிக் ஆசிட் கொடுத்தேன்' }),
          v(-15, { category: 'pregnant', pregnancy_month: 6, checks: ['BP', 'Weight', 'Hb'], bp: '118/78', medicines: ['Iron (IFA) tablets', 'Calcium'], next_visit_date: dayOffset(0), notes: 'TT 2nd dose done',
            transcript: 'மீனா ஆறாவது மாதம் பிபி 118 பை 78 இரும்பு மாத்திரை கால்சியம் கொடுத்தேன் அடுத்த வருகை இரண்டு வாரம் கழித்து' }),
        ] },
      { id: 'b2', lang: 'ta', name: 'Kavya', aliases: ['காவ்யா', 'काव्या'], category: 'child', pregnancyMonth: null, babyAge: '9 months', nextVisit: dayOffset(0),
        visits: [
          v(-56, { category: 'child', baby_age: '7 months', checks: ['Weight'], medicines: ['Vitamin A'], next_visit_date: dayOffset(-28),
            transcript: 'காவ்யா ஏழு மாசம் குழந்தை எடை பார்த்தேன் வைட்டமின் ஏ கொடுத்தேன்' }),
          v(-28, { category: 'child', baby_age: '8 months', checks: ['Weight'], medicines: ['Pentavalent vaccine'], next_visit_date: dayOffset(0), notes: 'Measles (MR) vaccine due next',
            transcript: 'காவ்யா எட்டு மாசம் குழந்தை தடுப்பூசி போட்டாச்சு அடுத்த வருகை நாலு வாரம் கழித்து' }),
        ] },
      // ---- Hindi
      { id: 'b3', lang: 'hi', name: 'Sunita Devi', aliases: ['சுனிதா', 'सुनीता'], category: 'pregnant', pregnancyMonth: 5, babyAge: null, nextVisit: dayOffset(-2),
        visits: [
          v(-62, { category: 'pregnant', pregnancy_month: 3, checks: ['Weight', 'Hb'], medicines: ['Folic acid'], next_visit_date: dayOffset(-32),
            transcript: 'सुनीता तीसरा महीना वज़न और खून की जाँच की फोलिक एसिड दिया' }),
          v(-32, { category: 'pregnant', pregnancy_month: 4, checks: ['BP', 'Weight'], bp: '110/70', medicines: ['Iron (IFA) tablets'], next_visit_date: dayOffset(-2),
            transcript: 'सुनीता चौथा महीना बीपी 110 बटा 70 आयरन दिया अगली विज़िट एक महीने बाद' }),
        ] },
      { id: 'b4', lang: 'hi', name: 'Pooja Yadav', aliases: ['பூஜா', 'पूजा'], category: 'pregnant', pregnancyMonth: 9, babyAge: null, nextVisit: dayOffset(2),
        visits: [
          v(-20, { category: 'pregnant', pregnancy_month: 8, checks: ['BP', 'Weight'], bp: '126/84', medicines: ['Iron (IFA) tablets', 'Calcium'], next_visit_date: dayOffset(-5),
            transcript: 'पूजा आठवां महीना बीपी 126 बटा 84 आयरन और कैल्शियम दिया' }),
          v(-5, { category: 'pregnant', pregnancy_month: 9, checks: ['BP'], bp: '130/86', medicines: ['Iron (IFA) tablets'], next_visit_date: dayOffset(2), notes: 'Delivery plan discussed, PHC bag ready',
            transcript: 'पूजा नौवां महीना बीपी 130 बटा 86 डिलीवरी प्लान बताया अगली विज़िट एक हफ्ते बाद' }),
        ] },
      // ---- English (two Priyas: shows the "Priya K or Priya M?" question)
      { id: 'b5', lang: 'en', name: 'Priya K', aliases: ['பிரியா', 'प्रिया'], category: 'pregnant', pregnancyMonth: 8, babyAge: null, nextVisit: dayOffset(0),
        visits: [
          v(-35, { category: 'pregnant', pregnancy_month: 7, checks: ['BP', 'Weight'], bp: '120/80', medicines: ['Iron (IFA) tablets'], next_visit_date: dayOffset(-14),
            transcript: 'Priya K, seventh month, BP 120 by 80, weight checked, iron tablets given, next visit in three weeks' }),
          v(-14, { category: 'pregnant', pregnancy_month: 8, checks: ['BP'], bp: '124/82', medicines: ['Calcium'], next_visit_date: dayOffset(0),
            transcript: 'Priya K, eighth month, BP 124 by 82, calcium given, next visit in 2 weeks' }),
        ] },
      { id: 'b6', lang: 'en', name: 'Priya M', aliases: ['பிரியா', 'प्रिया'], category: 'newborn', pregnancyMonth: null, babyAge: '10 days', nextVisit: dayOffset(0),
        visits: [
          v(-7, { category: 'newborn', baby_age: '3 days', checks: ['Weight', 'Temperature'], medicines: ['BCG vaccine'], next_visit_date: dayOffset(-3), notes: 'Breastfeeding well',
            transcript: 'Priya M, baby 3 days old, weight and temperature checked, BCG given, breastfeeding well' }),
          v(-3, { category: 'newborn', baby_age: '7 days', checks: ['Weight'], next_visit_date: dayOffset(0),
            transcript: 'Priya M, baby 7 days old, weight checked, next visit in 3 days' }),
        ] },
    ];
  }
  const SEED_VERSION = 2; // bump to replace older demo data saved in a browser

  // ---------------------------------------------------------------- state
  const state = {
    lang: store.get('sv.lang', 'ta-IN'),
    settings: store.get('sv.settings', { ashaName: 'Lakshmi', phcPhone: '108', autoListen: true }),
    beneficiaries: (store.get('sv.seedVersion', 1) === SEED_VERSION && store.get('sv.beneficiaries', null)) || seedBeneficiaries(),
    ai: false,
    draft: null, // current visit being reviewed
    failures: 0,
    confirmTurns: 0,
    choiceResolver: null,
    busy: false,
  };
  const persist = () => { store.set('sv.beneficiaries', state.beneficiaries); store.set('sv.seedVersion', SEED_VERSION); };
  persist();

  const code = () => state.lang.slice(0, 2); // 'ta' | 'hi' | 'en'
  const ui = (k) => (UI[code()] && UI[code()][k]) || UI.en[k] || k;
  const fill = (s, vars) => String(s).replace(/\{(\w+)\}/g, (_, k) => (vars && vars[k] !== undefined ? vars[k] : ''));
  const msg = (k, vars, lc) => fill((SAY[lc || code()] || SAY.en)[k] || SAY.en[k], vars);

  // ---------------------------------------------------------------- speech output
  let voices = [];
  function loadVoices() { try { voices = window.speechSynthesis ? speechSynthesis.getVoices() : []; } catch { voices = []; } }
  loadVoices();
  if (window.speechSynthesis) speechSynthesis.onvoiceschanged = loadVoices;

  function voiceFor(lc) { return voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(lc)); }
  /** Language we can actually speak in: chosen language if a voice exists, else English. */
  function spokenCode() {
    if (!voices.length) return code();
    return voiceFor(code()) ? code() : 'en';
  }

  let currentUtterance = null; // keep a reference: Chrome can drop onend for garbage-collected utterances
  function speak(text, lc) {
    return new Promise((resolve) => {
      if (!('speechSynthesis' in window) || !text) return resolve();
      abortListening(); // the mic must never be open while the app is talking
      try { speechSynthesis.cancel(); } catch { /* ignore */ }
      const u = new SpeechSynthesisUtterance(text);
      currentUtterance = u;
      const target = lc || spokenCode();
      const v = voiceFor(target) || (target === 'en' ? voiceFor('en') : null);
      if (v) { u.voice = v; u.lang = v.lang; } else u.lang = target === 'en' ? 'en-IN' : state.lang;
      u.rate = 0.95;
      let done = false;
      const finish = () => { if (!done) { done = true; if (currentUtterance === u) currentUtterance = null; resolve(); } };
      u.onend = finish;
      u.onerror = finish;
      // Fallback in case onend never fires: after the estimated duration, keep waiting while the
      // engine is still talking (hard cap) so recognition never starts on top of speech.
      const started = Date.now();
      const estimate = Math.min(25000, 1500 + text.length * 95);
      const check = () => {
        if (done) return;
        let talking = false;
        try { talking = speechSynthesis.speaking || speechSynthesis.pending; } catch { /* ignore */ }
        if (!talking || Date.now() - started > estimate + 15000) finish();
        else setTimeout(check, 250);
      };
      setTimeout(check, estimate);
      speechSynthesis.speak(u);
    });
  }
  /** Show a message on screen (in UI language) and speak it (in a language we have a voice for). */
  async function say(key, vars, where) {
    status(msg(key, vars), where);
    await speak(msg(key, vars, spokenCode()));
  }

  // ---------------------------------------------------------------- speech input
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let activeRec = null;

  // Deliberate stops (user tap, save, cancel, app about to speak) end with 'aborted' when nothing
  // was heard, so they are not mistaken for noise and do not trigger "please say that again".
  function stopListening() {
    if (activeRec) { activeRec.userStopped = true; try { activeRec.stop(); } catch { /* ignore */ } }
  }
  function abortListening() {
    if (activeRec) { activeRec.userStopped = true; try { activeRec.abort(); } catch { /* ignore */ } }
  }

  function listenOnce(onInterim) {
    return new Promise((resolve, reject) => {
      if (!SR) return reject({ code: 'unsupported' });
      if (activeRec) { try { activeRec.abort(); } catch { /* ignore */ } activeRec = null; }
      try { speechSynthesis.cancel(); } catch { /* ignore */ }
      const r = new SR();
      activeRec = r;
      r.lang = state.lang;
      r.interimResults = true;
      r.continuous = false;
      r.maxAlternatives = 1;
      let finalText = '';
      let confidence = null;
      let error = null;
      r.onresult = (e) => {
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i];
          if (res.isFinal) { finalText += (finalText ? ' ' : '') + res[0].transcript.trim(); confidence = res[0].confidence; } else interim += res[0].transcript;
        }
        if (onInterim) onInterim((finalText + ' ' + interim).trim());
      };
      r.onerror = (e) => { error = e.error; };
      r.onend = () => {
        if (activeRec === r) activeRec = null;
        if (finalText.trim()) resolve({ text: finalText.trim(), confidence });
        else reject({ code: r.userStopped ? 'aborted' : error || 'no-speech' });
      };
      try { r.start(); } catch { activeRec = null; reject({ code: 'start-failed' }); }
    });
  }

  // ---------------------------------------------------------------- understanding
  async function checkAI() {
    try {
      const r = await fetch('/api/health', { cache: 'no-store' });
      const j = await r.json();
      state.ai = Boolean(j.ai);
    } catch { state.ai = false; }
    renderAIStatus();
  }

  function namesForAI() { return state.beneficiaries.map((b) => b.name); }

  async function extract(text, mode, current) {
    if (state.ai) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 12000);
      try {
        const r = await fetch('/api/extract', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text, mode, current, names: namesForAI(), today: todayStr(),
            weekday: today().toLocaleDateString('en-IN', { weekday: 'long' }),
          }),
          signal: ctrl.signal,
        });
        if (r.ok) {
          const j = await r.json();
          if (j && j.record) return { record: j.record, source: 'AI' };
        }
      } catch { /* fall through to on-device parser */ } finally { clearTimeout(timer); }
    }
    return { record: P.parse(text, { today: today() }), source: 'On-device' };
  }

  function resolveName(record, text) {
    if (record.name) {
      const m = P.matchName(record.name, state.beneficiaries);
      if (m.status === 'match' || m.status === 'ambiguous') return m;
      return { status: 'new', name: record.name };
    }
    return P.matchName(text, state.beneficiaries);
  }

  const isEmptyRecord = (r) => !r.category && !r.pregnancy_month && !r.baby_age && !r.bp && !r.next_visit_date
    && !(r.checks || []).length && !(r.medicines || []).length && !(r.danger_signs || []).length;

  // ---------------------------------------------------------------- UI helpers
  function show(screen) {
    $$('.screen').forEach((s) => s.classList.add('hidden'));
    $('#screen-' + screen).classList.remove('hidden');
    window.scrollTo(0, 0);
    if (screen === 'home') renderHome();
    if (screen === 'people') renderPeople();
    if (screen === 'report') renderReport();
    if (screen === 'settings') renderSettings();
  }
  function currentScreen() { const s = $$('.screen').find((x) => !x.classList.contains('hidden')); return s ? s.id.replace('screen-', '') : 'home'; }

  function status(text, where, kind) {
    const el = where === 'review' || (!where && currentScreen() === 'review') ? $('#reviewStatus') : $('#statusMsg');
    if (!text) { el.classList.add('hidden'); return; }
    el.textContent = text;
    el.className = 'status' + (kind ? ' ' + kind : '');
  }
  function clearStatus() { $('#statusMsg').classList.add('hidden'); $('#reviewStatus').classList.add('hidden'); }

  function setMic(mode) {
    const btn = $('#micBtn');
    btn.classList.toggle('listening', mode === 'listening');
    btn.classList.toggle('busy', mode === 'busy');
    $('#micLabel').textContent = mode === 'listening' ? ui('tapToStop') : mode === 'busy' ? '…' : ui('speak');
  }

  function applyI18n() {
    document.documentElement.lang = code();
    $$('[data-i18n]').forEach((el) => { el.textContent = ui(el.dataset.i18n); });
    $('#langSelect').value = state.lang;
  }

  function fmtDate(ymd, lc) {
    if (!ymd) return msg('notSet', null, lc);
    const [y, m, d] = ymd.split('-').map(Number);
    const locale = { ta: 'ta-IN', hi: 'hi-IN', en: 'en-IN' }[lc || code()];
    return new Date(y, m - 1, d).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });
  }
  function fmtShort(ymd) {
    if (!ymd) return '—';
    const [y, m, d] = ymd.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  }
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const LANG_NAME = { ta: 'தமிழ்', hi: 'हिन्दी', en: 'English' };
  function describe(b) {
    let s = '';
    if (b.category === 'pregnant') s = `🤰 ${b.pregnancyMonth ? ui('month') + ' ' + b.pregnancyMonth : ui('pregnant')}`;
    else if (b.category === 'newborn') s = `👶 ${ui('newborn')}${b.babyAge ? ' · ' + b.babyAge : ''}`;
    else if (b.category === 'child') s = `🧒 ${ui('child')}${b.babyAge ? ' · ' + b.babyAge : ''}`;
    return LANG_NAME[b.lang] ? `${s}${s ? ' · ' : ''}${LANG_NAME[b.lang]}` : s;
  }
  const lastVisit = (b) => (b.visits && b.visits.length ? b.visits[b.visits.length - 1] : null);
  const visitedToday = (b) => (b.visits || []).some((v) => v.date === todayStr());

  function dueToday() {
    const t = todayStr();
    return state.beneficiaries
      .filter((b) => b.nextVisit && b.nextVisit <= t && !visitedToday(b))
      .sort((a, b) => a.nextVisit.localeCompare(b.nextVisit));
  }

  // ---------------------------------------------------------------- renderers
  function renderHome() {
    const due = dueToday();
    const first = due[0] ? due[0].name : '';
    $('#greeting').textContent = msg('greeting', { name: state.settings.ashaName, n: due.length }) + (first ? msg('greetingFirst', { x: first }) : '');
    const done = state.beneficiaries.filter(visitedToday);
    const list = $('#dueList');
    if (!due.length && !done.length) { list.innerHTML = `<li class="empty">${esc(msg('dueNone'))}</li>`; return; }
    list.innerHTML = due.map((b) => {
      const overdue = b.nextVisit < todayStr();
      return `<li class="item"><button class="item-main" data-open="${b.id}"><div class="name">${esc(b.name)}</div><div class="meta">${esc(describe(b))}</div></button>
        <span class="pill ${overdue ? 'overdue' : ''}">${esc(overdue ? ui('pillOverdue') + ' · ' + fmtShort(b.nextVisit) : ui('pillDue'))}</span></li>`;
    }).join('') + done.map((b) => `<li class="item"><button class="item-main" data-open="${b.id}"><div class="name">${esc(b.name)}</div><div class="meta">${esc(describe(b))}</div></button><span class="pill done">✓ ${esc(ui('pillVisited'))}</span></li>`).join('');
  }

  function renderPeople() {
    const list = [...state.beneficiaries].sort((a, b) => (a.nextVisit || '9').localeCompare(b.nextVisit || '9'));
    $('#peopleList').innerHTML = list.map((b) => `<li class="item"><button class="item-main" data-open="${b.id}">
      <div class="name">${esc(b.name)}</div><div class="meta">${esc(describe(b))}</div></button>
      <span class="pill ${b.nextVisit && b.nextVisit < todayStr() ? 'overdue' : ''}">${esc(ui('pillNext'))}: ${fmtShort(b.nextVisit)}</span></li>`).join('');
  }

  function renderDetail(id) {
    const b = state.beneficiaries.find((x) => x.id === id);
    if (!b) return;
    show('detail');
    $('#detailName').textContent = b.name;
    const rows = [...(b.visits || [])].reverse().map((v) => `<tr><td>${fmtShort(v.date)}</td><td>${esc([
      v.pregnancy_month ? ui('month') + ' ' + v.pregnancy_month : '', v.baby_age || '', v.bp ? 'BP ' + v.bp : '',
      (v.checks || []).filter((c) => c !== 'BP').join(', '), (v.medicines || []).join(', '), v.notes || '',
    ].filter(Boolean).join(' · '))}${(v.danger_signs || []).length ? ` <strong style="color:var(--red)">⚠️ ${esc(v.danger_signs.join(', '))}</strong>` : ''}</td></tr>`).join('');
    $('#detailBody').innerHTML = `<div class="card"><p>${esc(describe(b))}</p><p><strong>${esc(ui('fNext'))}:</strong> ${esc(fmtDate(b.nextVisit))}</p></div>
      <h2>${esc(ui('visitHistory'))}</h2>${rows ? `<table><thead><tr><th>${esc(ui('date'))}</th><th>${esc(ui('details'))}</th></tr></thead><tbody>${rows}</tbody></table>` : `<p class="empty">${esc(ui('noVisits'))}</p>`}`;
  }

  function monthStats() {
    const ym = todayStr().slice(0, 7);
    const visits = [];
    state.beneficiaries.forEach((b) => (b.visits || []).forEach((v) => { if (v.date.startsWith(ym)) visits.push({ b, v }); }));
    const by = { pregnant: 0, newborn: 0, child: 0 };
    visits.forEach(({ v, b }) => { const c = v.category || b.category; if (by[c] !== undefined) by[c]++; });
    const danger = visits.filter(({ v }) => (v.danger_signs || []).length);
    const overdue = state.beneficiaries.filter((b) => b.nextVisit && b.nextVisit < todayStr() && !visitedToday(b));
    const upcoming = state.beneficiaries.filter((b) => b.nextVisit && b.nextVisit > todayStr() && b.nextVisit <= dayOffset(7));
    return { ym, visits, by, danger, overdue, upcoming };
  }

  function renderReport() {
    const s = monthStats();
    const monthName = today().toLocaleDateString({ ta: 'ta-IN', hi: 'hi-IN', en: 'en-IN' }[code()], { month: 'long', year: 'numeric' });
    const rows = s.visits.sort((a, b) => b.v.date.localeCompare(a.v.date)).map(({ b, v }) => { const c = v.category || b.category; return `<tr><td>${fmtShort(v.date)}</td><td>${esc(b.name)}</td><td>${esc(c ? ui(c) : '')}</td><td>${(v.danger_signs || []).length ? '⚠️ ' + esc(v.danger_signs.join(', ')) : ''}</td></tr>`; }).join('');
    const L = (k) => esc(ui(k));
    $('#reportBody').innerHTML = `
      <p class="muted">${esc(state.settings.ashaName)} · ${esc(monthName)}</p>
      <div class="stat-grid">
        <div class="stat"><div class="n">${s.visits.length}</div><div class="l">${L('totalVisits')}</div></div>
        <div class="stat"><div class="n">${s.by.pregnant}</div><div class="l">${L('pregVisits')}</div></div>
        <div class="stat"><div class="n">${s.by.newborn}</div><div class="l">${L('newbornVisits')}</div></div>
        <div class="stat"><div class="n">${s.by.child}</div><div class="l">${L('childVisits')}</div></div>
        <div class="stat"><div class="n" style="color:var(--red)">${s.overdue.length}</div><div class="l">${L('overdueFollow')}</div></div>
        <div class="stat"><div class="n" style="color:var(--amber)">${s.danger.length}</div><div class="l">${L('dangerVisits')}</div></div>
      </div>
      <div class="card"><strong>${L('overdueLbl')}:</strong> ${s.overdue.map((b) => esc(b.name)).join(', ') || L('none')}<br/>
      <strong>${L('due7')}:</strong> ${s.upcoming.map((b) => `${esc(b.name)} (${fmtShort(b.nextVisit)})`).join(', ') || L('none')}</div>
      ${rows ? `<table><thead><tr><th>${L('date')}</th><th>${L('name')}</th><th>${L('type')}</th><th>${L('flags')}</th></tr></thead><tbody>${rows}</tbody></table>` : `<p class="empty">${L('noVisitsMonth')}</p>`}`;
  }

  function reportText() {
    const s = monthStats();
    return `Saathi Voice report — ${state.settings.ashaName}, ${today().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}\n`
      + `Total visits: ${s.visits.length}\nPregnancy: ${s.by.pregnant}, Newborn: ${s.by.newborn}, Child: ${s.by.child}\n`
      + `Overdue follow-ups: ${s.overdue.length}${s.overdue.length ? ' (' + s.overdue.map((b) => b.name).join(', ') + ')' : ''}\n`
      + `Visits with danger signs (referred): ${s.danger.length}`;
  }

  function renderSettings() {
    const f = $('#settingsForm').elements;
    f.namedItem('ashaName').value = state.settings.ashaName;
    f.namedItem('phcPhone').value = state.settings.phcPhone;
    f.namedItem('autoListen').checked = state.settings.autoListen !== false;
    $('#srStatus').textContent = SR ? `Available (${state.lang}). Uses the browser's speech service — Chrome or Edge, internet needed.` : 'Not available in this browser — use Chrome or Edge, or type instead.';
    renderAIStatus();
  }

  function renderAIStatus() {
    $('#aiBadge').textContent = state.ai ? 'AI: on' : 'On-device';
    $('#aiBadge').title = state.ai ? 'Sentences are understood with the AI model (GEMINI_API_KEY set).' : 'AI key not set — using the built-in on-device parser.';
    const el = $('#aiStatus');
    if (el) el.textContent = state.ai ? 'AI extraction on (any language, code-mixed speech).' : 'AI key not set — using the on-device parser (best with English, Tanglish, Hinglish and common Tamil/Hindi phrases).';
  }

  // ---------------------------------------------------------------- review form
  const FIELDS = ['name', 'category', 'pregnancy_month', 'baby_age', 'bp', 'next_visit_date', 'checks', 'medicines', 'notes', 'danger_signs'];
  const LIST_FIELDS = ['checks', 'medicines', 'danger_signs'];

  // Note: use elements.namedItem — form.name would return the form's own name attribute.
  const field = (k) => $('#visitForm').elements.namedItem(k);
  function writeForm(d, changed) {
    FIELDS.forEach((k) => {
      const val = d[k];
      const el = field(k);
      el.value = LIST_FIELDS.includes(k) ? (val || []).join(', ') : val == null ? '' : val;
      el.classList.toggle('changed', Boolean(changed && changed.includes(k)));
      el.classList.remove('missing');
    });
    $('#newTag').classList.toggle('hidden', !d.isNew);
  }

  function readForm() {
    const d = { ...state.draft };
    FIELDS.forEach((k) => {
      const raw = field(k).value.trim();
      if (LIST_FIELDS.includes(k)) d[k] = raw ? raw.split(',').map((x) => x.trim()).filter(Boolean) : [];
      else if (k === 'pregnancy_month') d[k] = raw ? Number(raw) : null;
      else d[k] = raw || null;
    });
    return d;
  }

  function readBackText(d, lc, onlyKeys) {
    const want = (k) => !onlyKeys || onlyKeys.includes(k);
    const parts = [];
    const [s, dia] = d.bp ? d.bp.split('/') : [];
    const meds = (d.medicines || []).join(', ');
    const otherChecks = (d.checks || []).filter((c) => c !== 'BP').join(', ');
    if (lc === 'ta') {
      if (want('name') && d.name) parts.push(d.name + '.');
      if (want('pregnancy_month') && d.pregnancy_month) parts.push(`${d.pregnancy_month} மாதம்.`);
      if (want('baby_age') && d.baby_age) parts.push(`குழந்தை வயது ${d.baby_age}.`);
      if (want('bp') && d.bp) parts.push(`பிபி ${s} பை ${dia}.`);
      if (want('checks') && otherChecks) parts.push(`${otherChecks} பார்க்கப்பட்டது.`);
      if (want('medicines') && meds) parts.push(`${meds} கொடுக்கப்பட்டது.`);
      if (want('next_visit_date')) parts.push(`அடுத்த வருகை ${fmtDate(d.next_visit_date, 'ta')}.`);
    } else if (lc === 'hi') {
      if (want('name') && d.name) parts.push(d.name + '.');
      if (want('pregnancy_month') && d.pregnancy_month) parts.push(`${d.pregnancy_month} महीना.`);
      if (want('baby_age') && d.baby_age) parts.push(`बच्चे की उम्र ${d.baby_age}.`);
      if (want('bp') && d.bp) parts.push(`बीपी ${s} बटा ${dia}.`);
      if (want('checks') && otherChecks) parts.push(`${otherChecks} जाँचा गया.`);
      if (want('medicines') && meds) parts.push(`${meds} दिया गया.`);
      if (want('next_visit_date')) parts.push(`अगली विज़िट ${fmtDate(d.next_visit_date, 'hi')}.`);
    } else {
      const ord = (n) => n + ({ 1: 'st', 2: 'nd', 3: 'rd' }[n] || 'th');
      if (want('name') && d.name) parts.push(d.name + '.');
      if (want('pregnancy_month') && d.pregnancy_month) parts.push(`${ord(d.pregnancy_month)} month.`);
      if (want('baby_age') && d.baby_age) parts.push(`Baby ${d.baby_age} old.`);
      if (want('bp') && d.bp) parts.push(`BP ${s} by ${dia}.`);
      if (want('checks') && otherChecks) parts.push(`${otherChecks} checked.`);
      if (want('medicines') && meds) parts.push(`${meds} given.`);
      if (want('next_visit_date')) parts.push(`Next visit ${fmtDate(d.next_visit_date, 'en')}.`);
    }
    if (want('danger_signs') && (d.danger_signs || []).length && onlyKeys) parts.push((d.danger_signs || []).join(', ') + '.');
    parts.push(msg('askSave', null, lc));
    return parts.join(' ');
  }

  // ---------------------------------------------------------------- main flows
  async function onMicTap() {
    if (activeRec) { stopListening(); return; }
    if (state.busy) return;
    clearStatus();
    await captureCommand();
  }

  async function captureCommand() {
    setMic('listening');
    $('#liveBox').classList.remove('hidden');
    $('#liveText').textContent = '';
    let heard;
    try {
      heard = await listenOnce((t) => { $('#liveText').textContent = t; });
    } catch (e) {
      // only recognition errors land here; errors later in the flow must not be treated as noise
      setMic('idle');
      return handleListenError(e.code, captureCommand, true);
    }
    setMic('idle');
    const { text, confidence } = heard;
    if (confidence !== null && confidence > 0 && confidence < 0.4 && state.failures < 1) {
      state.failures++;
      await say('noisy');
      return captureCommand();
    }
    state.failures = 0;
    await handleCommand(text);
  }

  async function handleListenError(errCode, retry, fromHome) {
    if (errCode === 'aborted') return;
    if (errCode === 'unsupported') { status(msg('unsupported'), null, 'err'); $('.type-box').open = true; return; }
    if (errCode === 'not-allowed' || errCode === 'service-not-allowed') { status(msg('micDenied'), null, 'err'); $('.type-box').open = true; return; }
    if (errCode === 'network') { status(msg('network'), null, 'err'); $('.type-box').open = true; return; }
    state.failures++;
    if (state.failures >= 2) {
      state.failures = 0;
      if (fromHome) {
        // After two failed tries, open the form pre-filled with whatever we have so she can tap to finish.
        const partial = $('#liveText').textContent.trim();
        await openReview(partial ? P.parse(partial, { today: today() }) : P.parse('', { today: today() }), partial, 'On-device', { silent: true });
        await say('tapInstead', null, 'review');
      }
      return;
    }
    await say('noisy');
    return retry();
  }

  async function handleCommand(text) {
    state.busy = true;
    setMic('busy');
    status('…', null, 'ok');
    let res;
    try { res = await extract(text); } finally { state.busy = false; setMic('idle'); }
    clearStatus();
    const { record, source } = res;
    const intent = record.intent;

    if (intent === 'due_today') return speakDue();
    if (intent === 'report') {
      show('report');
      return say('reportReady', { n: monthStats().visits.length }, 'home');
    }
    if (intent === 'last_visit') {
      const m = resolveName(record, text);
      const b = m.status === 'match' ? m.beneficiary : m.status === 'ambiguous' ? m.candidates[0] : null;
      if (!b) return say('whoQ');
      renderDetail(b.id);
      const lv = lastVisit(b);
      const lc = spokenCode();
      if (!lv) return speak(msg('lastVisitNone', { name: b.name }, lc));
      return speak(msg('lastVisit', { name: b.name, date: fmtDate(lv.date, lc), next: fmtDate(b.nextVisit, lc) }, lc));
    }

    const nm = resolveName(record, text);
    if (isEmptyRecord(record) && nm.status !== 'match' && nm.status !== 'ambiguous') {
      $('#liveBox').classList.add('hidden');
      return say('notUnderstood');
    }
    return openReview(record, text, source, { nameMatch: nm });
  }

  async function openReview(record, transcript, source, opts) {
    opts = opts || {};
    const nm = opts.nameMatch || resolveName(record, transcript || '');
    const d = {
      ...record,
      checks: record.checks || [], medicines: record.medicines || [], danger_signs: record.danger_signs || [],
      transcript: transcript || '', source,
      beneficiaryId: null, isNew: false, name: record.name || null,
    };
    if (nm.status === 'match') { d.beneficiaryId = nm.beneficiary.id; d.name = nm.beneficiary.name; }
    else if (nm.status === 'new') { d.name = nm.name; d.isNew = true; }
    else if (nm.status === 'ambiguous') { d.name = nm.candidates[0].name.split(' ')[0]; }
    // carry known context from the beneficiary when not spoken
    if (d.beneficiaryId) {
      const b = state.beneficiaries.find((x) => x.id === d.beneficiaryId);
      if (b && !d.category) d.category = b.category;
    }
    state.draft = d;
    state.confirmTurns = 0;
    $('#reviewTranscript').textContent = transcript || '—';
    $('#sourceTag').textContent = source;
    $('#disambig').classList.add('hidden');
    writeForm(d);
    show('review');
    $('#liveBox').classList.add('hidden');
    clearStatus();
    if (opts.silent) return;

    // 1) Which person? (e.g. two beneficiaries called Priya)
    if (nm.status === 'ambiguous') {
      const chosen = await askWhich(nm.candidates);
      if (!state.draft) return;
      if (chosen) {
        state.draft.beneficiaryId = chosen.id;
        state.draft.name = chosen.name;
        if (!state.draft.category) state.draft.category = chosen.category;
        state.draft.isNew = false;
        writeForm(state.draft, ['name']);
      }
    }
    // 2) Danger signs -> urgent banner, never advice
    if ((state.draft.danger_signs || []).length) {
      showUrgent(state.draft.danger_signs);
      await say('urgent', null, 'review');
      if (!state.draft) return; // cancelled while speaking
    }
    // 3) Missing next visit date -> ask only for that
    if (!state.draft.next_visit_date) await askMissingDate();
    if (!state.draft) return;
    // 4) Read back and listen for yes / correction
    await readBackAndConfirm();
  }

  function askWhich(candidates) {
    return new Promise(async (resolve) => {
      state.choiceResolver = (b) => { state.choiceResolver = null; $('#disambig').classList.add('hidden'); resolve(b); };
      const opts = candidates.map((c) => c.name);
      const lc = spokenCode();
      $('#disambigQ').textContent = msg('whichName', { opts: opts.join(msg('or')) });
      $('#disambigBtns').innerHTML = candidates.map((c) => `<button class="btn" data-choose="${c.id}">${esc(c.name)}<br/><small class="muted">${esc(describe(c))}</small></button>`).join('');
      $('#disambig').classList.remove('hidden');
      await speak(msg('whichName', { opts: opts.join(msg('or', null, lc)) }, lc));
      if (!state.choiceResolver) return; // already tapped
      try {
        const { text } = await listenWithBox();
        const b = matchChoice(text, candidates);
        if (b && state.choiceResolver) return state.choiceResolver(b);
      } catch { /* fall through to tap */ }
      if (state.choiceResolver) status(msg('tapName'), 'review');
    });
  }

  function matchChoice(text, candidates) {
    const t = P.normalize(text);
    const ordinal = [/(^|\s)(first|1st|one|முதல்|முதலாவது|पहला|पहली|पहले)(\s|$)/, /(^|\s)(second|2nd|two|இரண்டாவது|ரெண்டாவது|दूसरा|दूसरी|दूसरे)(\s|$)/, /(^|\s)(third|3rd|மூன்றாவது|तीसरा)(\s|$)/];
    for (let i = 0; i < ordinal.length && i < candidates.length; i++) if (ordinal[i].test(t)) return candidates[i];
    const toks = t.split(/[\s,.]+/).filter(Boolean);
    let best = null, bestScore = 0;
    for (const c of candidates) {
      const surname = P.normalize(c.name).split(' ').slice(1).join(' ');
      if (!surname) continue;
      for (const tok of toks) {
        let sc = P.similarity(tok, surname);
        if (surname.length <= 2 && tok.length <= 3 && tok[0] === surname[0]) sc = Math.max(sc, 0.9);
        if (sc > bestScore) { bestScore = sc; best = c; }
      }
    }
    return bestScore >= 0.7 ? best : null;
  }

  function listenWithBox() {
    $('#confirmLive').classList.remove('hidden');
    $('#confirmText').textContent = '';
    return listenOnce((t) => { $('#confirmText').textContent = t; })
      .finally(() => $('#confirmLive').classList.add('hidden'));
  }

  async function askMissingDate() {
    field('next_visit_date').classList.add('missing');
    for (let attempt = 0; attempt < 2 && state.draft; attempt++) {
      await say('askDate', null, 'review');
      if (!state.draft) return; // cancelled while speaking: do not open the mic
      try {
        const { text } = await listenWithBox();
        if (P.isCancel(text)) return cancelDraft();
        const date = P.parseNextVisit(P.normalize(text), today()) || (state.ai ? (await extract('next visit ' + text)).record.next_visit_date : null);
        if (date) {
          state.draft = { ...readForm(), next_visit_date: date };
          writeForm(state.draft, ['next_visit_date']);
          clearStatus();
          return;
        }
      } catch (e) {
        if (e.code === 'aborted' || e.code === 'unsupported' || e.code === 'not-allowed') break;
      }
    }
    if (state.draft) status(msg('dateNotCaught'), 'review');
  }

  async function readBackAndConfirm(onlyKeys) {
    if (!state.draft) return;
    const d = readForm();
    const lc = spokenCode();
    const text = readBackText(d, lc, onlyKeys);
    status(readBackText(d, code(), onlyKeys), 'review', 'ok');
    await speak(text, lc);
    if (!state.draft || currentScreen() !== 'review') return;
    if (state.settings.autoListen !== false) await listenConfirm();
  }

  async function listenConfirm() {
    if (!state.draft) return;
    if (state.confirmTurns >= 4) return; // never loop forever; buttons still work
    state.confirmTurns++;
    try {
      const { text } = await listenWithBox();
      await handleConfirm(text);
    } catch (e) {
      // silence or noise while confirming: just leave the buttons for her
      if (e.code === 'not-allowed' || e.code === 'network' || e.code === 'unsupported') status(msg(e.code === 'not-allowed' ? 'micDenied' : e.code), 'review', 'err');
    }
  }

  async function handleConfirm(text) {
    if (!state.draft) return;
    if (P.isCancel(text)) return cancelDraft();
    if (P.isYes(text)) return saveDraft();
    // Anything else is a correction. Remove a leading "no" (whole word only, so "November 30" stays intact).
    const correction = text.replace(/^\s*(no|nope|illa|illai|nahi|nahin|இல்லை|இல்ல|நோ|नहीं|नही|ना|नो)(?=[\s,.!?-]|$)[\s,.!?-]*/i, '').trim();
    if (!correction) {
      await say('whatChange', null, 'review');
      return listenConfirm();
    }
    await applyCorrection(correction);
  }

  async function applyCorrection(correctionText) {
    const before = readForm();
    let updated = { ...before };
    const { record } = await extract(correctionText, 'correction', {
      name: before.name, category: before.category, pregnancy_month: before.pregnancy_month, baby_age: before.baby_age, bp: before.bp,
      checks: before.checks, medicines: before.medicines, notes: before.notes, next_visit_date: before.next_visit_date, danger_signs: before.danger_signs,
    });
    if (!state.draft) return; // cancelled while the AI was thinking: do not bring the draft back
    const scalar = ['category', 'pregnancy_month', 'baby_age', 'bp', 'next_visit_date', 'notes'];
    scalar.forEach((k) => { if (record[k] != null && record[k] !== '') updated[k] = record[k]; });
    LIST_FIELDS.forEach((k) => {
      const add = record[k] || [];
      if (!add.length) return;
      // The AI returns the full updated list, so it replaces. On-device, "No, calcium" replaces the
      // old value too; only an explicit "also / and / plus" appends.
      const wantsAppend = /(^|\s)(also|and|plus|too|மேலும்|கூட|और|भी)(\s|$)/i.test(correctionText);
      updated[k] = Array.from(new Set([...(!state.ai && wantsAppend ? before[k] || [] : []), ...add]));
    });
    // A different known name in the correction? ("No, it's Meera")
    const nm = P.matchName(correctionText, state.beneficiaries);
    if (nm.status === 'match' && nm.beneficiary.name !== before.name) {
      updated.name = nm.beneficiary.name; updated.beneficiaryId = nm.beneficiary.id; updated.isNew = false;
    } else if (record.name && state.ai && record.name !== before.name) {
      const m2 = P.matchName(record.name, state.beneficiaries);
      if (m2.status === 'match') { updated.name = m2.beneficiary.name; updated.beneficiaryId = m2.beneficiary.id; updated.isNew = false; }
    }
    const changed = FIELDS.filter((k) => JSON.stringify(before[k] ?? null) !== JSON.stringify(updated[k] ?? null));
    if (!changed.length) {
      await say('notUnderstood', null, 'review');
      return listenConfirm();
    }
    state.draft = updated;
    writeForm(updated, changed);
    if ((updated.danger_signs || []).length) showUrgent(updated.danger_signs);
    await readBackAndConfirm(changed);
  }

  function showUrgent(signs) {
    $('#urgentText').textContent = signs.join(', ');
    $('#callPhc').href = 'tel:' + (state.settings.phcPhone || '108').replace(/[^\d+]/g, '');
    $('#urgentBanner').classList.remove('hidden');
  }

  async function saveDraft() {
    if (!state.draft) return;
    stopListening();
    // The Save button sits outside <form>, so run the HTML5 checks (month 1-9, BP pattern) by hand.
    if (!$('#visitForm').reportValidity()) return;
    const d = readForm();
    if (!d.name) { field('name').classList.add('missing'); return say('whoQ', null, 'review'); }
    let b = d.beneficiaryId ? state.beneficiaries.find((x) => x.id === d.beneficiaryId) : null;
    if (!b) {
      const m = P.matchName(d.name, state.beneficiaries);
      if (m.status === 'match' && P.normalize(m.beneficiary.name) === P.normalize(d.name)) b = m.beneficiary;
    }
    if (!b) {
      b = { id: 'b' + Date.now(), name: d.name, aliases: [], category: d.category, pregnancyMonth: null, babyAge: null, nextVisit: null, visits: [] };
      state.beneficiaries.push(b);
    }
    const visit = {
      id: 'v' + Date.now(), date: todayStr(), category: d.category || b.category, pregnancy_month: d.pregnancy_month, baby_age: d.baby_age,
      checks: d.checks, bp: d.bp, medicines: d.medicines, notes: d.notes, next_visit_date: d.next_visit_date, danger_signs: d.danger_signs,
      transcript: d.transcript, source: d.source,
    };
    b.visits = b.visits || [];
    b.visits.push(visit);
    if (d.category) b.category = d.category;
    if (d.pregnancy_month) b.pregnancyMonth = d.pregnancy_month;
    if (d.baby_age) b.babyAge = d.baby_age;
    if (d.next_visit_date) b.nextVisit = d.next_visit_date;
    persist();
    state.draft = null;
    await say('saved', null, 'review');
    $('#reviewStatus').className = 'status ok';
    setTimeout(() => {
      $('#urgentBanner').classList.add('hidden');
      show('home');
      status('✓ ' + msg('saved') + ' — ' + b.name, 'home', 'ok');
    }, 700);
  }

  function cancelDraft() {
    stopListening();
    state.draft = null;
    if (state.choiceResolver) state.choiceResolver(null);
    $('#urgentBanner').classList.add('hidden');
    show('home');
    say('cancelled');
  }

  async function speakDue() {
    const due = dueToday();
    if (!due.length) return say('dueNone');
    return say('dueList', { n: due.length, names: due.map((b) => b.name).join(', ') });
  }

  // ---------------------------------------------------------------- events
  document.addEventListener('click', (e) => {
    const nav = e.target.closest('[data-nav]');
    if (nav) {
      stopListening();
      if (currentScreen() === 'review' && state.draft && nav.dataset.nav !== 'review') state.draft = null;
      if (nav.dataset.nav !== 'review' && state.choiceResolver) state.choiceResolver(null); // unblock askWhich()
      $('#urgentBanner').classList.add('hidden');
      show(nav.dataset.nav);
      return;
    }
    const open = e.target.closest('[data-open]');
    if (open) return renderDetail(open.dataset.open);
    const choose = e.target.closest('[data-choose]');
    if (choose && state.choiceResolver) {
      stopListening();
      const b = state.beneficiaries.find((x) => x.id === choose.dataset.choose);
      return state.choiceResolver(b);
    }
    const sample = e.target.closest('[data-sample]');
    if (sample) {
      if (state.busy) return;
      abortListening();
      $('#typeInput').value = sample.dataset.sample;
      return handleCommand(sample.dataset.sample);
    }
  });

  $('#micBtn').addEventListener('click', onMicTap);
  $('#speakDueBtn').addEventListener('click', speakDue);
  $('#typeForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const t = $('#typeInput').value.trim();
    if (!t || state.busy) return;
    abortListening();
    handleCommand(t);
  });
  $('#saveBtn').addEventListener('click', (e) => { e.preventDefault(); saveDraft(); });
  $('#cancelBtn').addEventListener('click', (e) => { e.preventDefault(); cancelDraft(); });
  $('#correctBtn').addEventListener('click', async (e) => {
    e.preventDefault();
    if (activeRec) { stopListening(); return; }
    state.confirmTurns = 0;
    await say('whatChange', null, 'review');
    if (!state.draft) return;
    let heard;
    try { heard = await listenWithBox(); } catch { return; /* buttons remain */ }
    await handleConfirm(heard.text);
  });
  $('#visitForm').addEventListener('input', () => { if (state.draft) state.draft = readForm(); });
  $('#printBtn').addEventListener('click', () => window.print());
  $('#shareBtn').addEventListener('click', () => window.open('https://wa.me/?text=' + encodeURIComponent(reportText()), '_blank', 'noopener'));
  $('#langSelect').addEventListener('change', (e) => {
    state.lang = e.target.value;
    store.set('sv.lang', state.lang);
    applyI18n();
    if (currentScreen() === 'review') {
      stopListening();
      state.draft = null;
      if (state.choiceResolver) state.choiceResolver(null);
      $('#urgentBanner').classList.add('hidden');
      show('home');
    } else show(currentScreen());
  });
  $('#settingsForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target.elements;
    state.settings = { ashaName: f.namedItem('ashaName').value.trim() || 'Lakshmi', phcPhone: f.namedItem('phcPhone').value.trim() || '108', autoListen: f.namedItem('autoListen').checked };
    store.set('sv.settings', state.settings);
    status('✓', 'home', 'ok');
    show('home');
  });
  $('#resetBtn').addEventListener('click', () => {
    state.beneficiaries = seedBeneficiaries();
    persist();
    show('home');
  });

  // ---------------------------------------------------------------- start
  applyI18n();
  show('home');
  checkAI();
  if (!SR) { status(msg('unsupported'), 'home', 'err'); $('.type-box').open = true; }
})();
