// Run: node tests/parser.test.js
const assert = require('assert');
const P = require('../public/parser.js');

const today = new Date(2026, 10, 28); // Saturday 28 Nov 2026
const people = [
  { id: 'b1', name: 'Meena S', aliases: ['மீனா', 'मीना'] },
  { id: 'b2', name: 'Meera R', aliases: ['மீரா', 'मीरा'] },
  { id: 'b3', name: 'Priya K', aliases: ['பிரியா', 'प्रिया'] },
  { id: 'b4', name: 'Priya M', aliases: ['பிரியா', 'प्रिया'] },
];
let passed = 0;
function test(name, fn) { fn(); passed++; console.log('✓', name); }

test('English full visit', () => {
  const r = P.parse('Meena, seventh month, BP 120 by 80, iron tablets given, next visit Tuesday', { today });
  assert.strictEqual(r.pregnancy_month, 7);
  assert.strictEqual(r.bp, '120/80');
  assert.deepStrictEqual(r.medicines, ['Iron (IFA) tablets']);
  assert.strictEqual(r.next_visit_date, '2026-12-01');
  assert.strictEqual(P.matchName('Meena seventh month', people).beneficiary.id, 'b1');
});
test('Tamil script', () => {
  const r = P.parse('மீனா ஏழாவது மாதம் பிபி 120 பை 80 அடுத்த வருகை செவ்வாய்', { today });
  assert.strictEqual(r.pregnancy_month, 7);
  assert.strictEqual(r.bp, '120/80');
  assert.strictEqual(r.next_visit_date, '2026-12-01');
  assert.strictEqual(P.matchName('மீனா ஏழாவது மாதம்', people).beneficiary.id, 'b1');
});
test('Hindi script', () => {
  const r = P.parse('मीना सातवां महीना बीपी 120 बटा 80 आयरन दिया अगली विज़िट मंगलवार', { today });
  assert.strictEqual(r.pregnancy_month, 7);
  assert.strictEqual(r.next_visit_date, '2026-12-01');
});
test('Ambiguous name asks', () => {
  assert.strictEqual(P.matchName('Priya baby 10 days old', people).status, 'ambiguous');
  assert.strictEqual(P.matchName('Priya K eighth month', people).beneficiary.id, 'b3');
});
test('New beneficiary', () => {
  const m = P.matchName('Kamala fourth month', people);
  assert.strictEqual(m.status, 'new');
  assert.strictEqual(m.name, 'Kamala');
});
test('Danger signs and negation', () => {
  assert.deepStrictEqual(P.parse('bleeding and severe headache', { today }).danger_signs, ['Bleeding', 'Severe headache']);
  assert.deepStrictEqual(P.parse('no bleeding', { today }).danger_signs, []);
  assert.deepStrictEqual(P.parse('बुखार नहीं है', { today }).danger_signs, []);
});
test('Relative dates', () => {
  assert.strictEqual(P.parse('next visit tomorrow', { today }).next_visit_date, '2026-11-29');
  assert.strictEqual(P.parse('next visit in 7 days', { today }).next_visit_date, '2026-12-05');
  assert.strictEqual(P.parse('next visit 5th December', { today }).next_visit_date, '2026-12-05');
});
test('Yes / no', () => {
  assert.ok(P.isYes('yes save it'));
  assert.ok(P.isYes('சரி'));
  assert.ok(P.isYes('हाँ'));
  assert.ok(!P.isYes('no, next visit Wednesday'));
});
test('Tamil-script English loanwords', () => {
  const r = P.parse('மீனா 7th மந்த் பிபி பை 120/80 அயன் டேப்லட்ஸ் கிவென் நெக்ஸ்ட் விசிட் டியூஸ்டே', { today });
  assert.strictEqual(r.pregnancy_month, 7);
  assert.strictEqual(r.bp, '120/80');
  assert.deepStrictEqual(r.medicines, ['Iron (IFA) tablets']);
  assert.strictEqual(r.next_visit_date, '2026-12-01');
  assert.strictEqual(P.parse('மீனா 7th மந்த் நெக்ஸ்ட் டே', { today }).next_visit_date, '2026-11-29');
  assert.ok(P.isYes('யெஸ்'));
});
test('Devanagari-script English loanwords', () => {
  const r = P.parse('मीना सेवंथ मंथ बीपी 120 बाय 80 नेक्स्ट विज़िट ट्यूज़डे', { today });
  assert.strictEqual(r.pregnancy_month, 7);
  assert.strictEqual(r.bp, '120/80');
  assert.strictEqual(r.next_visit_date, '2026-12-01');
});
test('Intents', () => {
  assert.strictEqual(P.parse('who is due today', { today }).intent, 'due_today');
  assert.strictEqual(P.parse('make my report', { today }).intent, 'report');
  assert.strictEqual(P.parse('when did I last visit Meena', { today }).intent, 'last_visit');
});
// ---------- demo phrases (submission checklist) ----------
test('Demo a) English full visit with commas', () => {
  const s = 'Meena, seventh month, BP 120 by 80, iron tablets given, next visit Tuesday';
  const r = P.parse(s, { today });
  assert.strictEqual(r.pregnancy_month, 7);
  assert.strictEqual(r.bp, '120/80');
  assert.deepStrictEqual(r.medicines, ['Iron (IFA) tablets']);
  assert.strictEqual(r.next_visit_date, '2026-12-01');
  const m = P.matchName(s, people);
  assert.strictEqual(m.status, 'match');
  assert.strictEqual(m.beneficiary.name, 'Meena S');
});
test('Demo b) correction "No, next visit Wednesday"', () => {
  const s = 'No, next visit Wednesday';
  assert.strictEqual(P.parse(s, { today }).next_visit_date, '2026-12-02');
  assert.strictEqual(P.isYes(s), false);
  assert.strictEqual(P.isNo(s), true);
});
test('Demo c) Tamil script with commas', () => {
  const r = P.parse('மீனா ஏழாவது மாதம், பிபி 120 பை 80, அடுத்த வருகை செவ்வாய்', { today });
  assert.strictEqual(r.pregnancy_month, 7);
  assert.strictEqual(r.bp, '120/80');
  assert.strictEqual(r.next_visit_date, '2026-12-01');
});
test('Demo d) ambiguous newborn visit', () => {
  const s = 'Priya, baby 10 days old, weight checked, BCG given, next visit Friday';
  const m = P.matchName(s, people);
  assert.strictEqual(m.status, 'ambiguous');
  assert.deepStrictEqual(m.candidates.map((c) => c.name).sort(), ['Priya K', 'Priya M']);
  const r = P.parse(s, { today });
  assert.strictEqual(r.category, 'newborn');
  assert.strictEqual(r.next_visit_date, '2026-12-04');
});
test('Demo e) danger signs', () => {
  const r = P.parse('Sunita, fifth month, bleeding and severe headache, next visit tomorrow', { today });
  assert.ok(r.danger_signs.includes('Bleeding'));
  assert.ok(r.danger_signs.includes('Severe headache'));
  assert.strictEqual(r.next_visit_date, '2026-11-29');
});
test('Demo f) new beneficiary, no next visit', () => {
  const s = 'Kamala, fourth month, BP 110 by 70';
  const m = P.matchName(s, people);
  assert.strictEqual(m.status, 'new');
  assert.strictEqual(m.name, 'Kamala');
  assert.strictEqual(P.parse(s, { today }).next_visit_date, null);
});
test('Demo g) query intents', () => {
  assert.strictEqual(P.parse('who is due today', { today }).intent, 'due_today');
  assert.strictEqual(P.parse('make my report', { today }).intent, 'report');
  assert.strictEqual(P.parse('when did I last visit Meena', { today }).intent, 'last_visit');
});
console.log(`\n${passed} tests passed`);

// Regression tests for the name-guess / slash-date fixes
(function () {
  const eq = (a, b, label) => { assert.deepStrictEqual(a, b, label); console.log('✓ ' + label); };
  eq(P.matchName('Seventh month visit for Kamala', []).name, 'Kamala', 'name after leading keyword');
  eq(P.matchName('குழந்தை 10 நாள் கமலா', []).name, 'கமலா', 'Tamil filler words skipped');
  eq(P.matchName('இன்று கமலா', []).name, 'கமலா', 'Tamil "today" is not a name');
  eq(P.matchName('आज कमला', []).name, 'कमला', 'Hindi "today" is not a name');
  eq(P.parse('next visit 5/12.', { today }).next_visit_date, '2026-12-05', 'slash date with trailing period');
})();

// Regression tests for baby-age parsing
(function () {
  const eq = (a, b, label) => { assert.deepStrictEqual(a, b, label); console.log('✓ ' + label); };
  const p1 = P.parse('Pooja ninth month BP 130/90 calcium given next visit in 2 weeks', { today });
  eq(p1.baby_age, null, '"next visit in 2 weeks" is not a baby age');
  eq(p1.next_visit_date, '2026-12-12', '"in 2 weeks" still sets next visit');
  const p2 = P.parse('Revathi 14 months old, measles vaccine given', { today });
  eq(p2.baby_age, '14 months', '"14 months old" is a baby age');
  eq(p2.category, 'child', '14 months old is a child');
  eq(P.parse('Priya, baby 10 days old, weight checked, next visit in 7 days', { today }).baby_age, '10 days', 'baby age kept next to a relative date');
  eq(P.parse('seventh month, next visit 3 days later', { today }).baby_age, null, '"3 days later" is not a baby age');
})();

// Regression tests from the QA audit (Tamil / Hindi spoken variants)
(function () {
  const eq = (a, b, label) => { assert.deepStrictEqual(a, b, label); console.log('✓ ' + label); };
  const pp = (s) => P.parse(s, { today });
  eq(P.matchName('कमला सातवां महीना बीपी 120 बटा 80', people).status, 'new', 'Hindi "महीना" does not match Meena');
  eq(P.matchName('मीना सातवां महीना', people).beneficiary.name, 'Meena S', 'Hindi "मीना" still matches Meena');
  eq(pp('காய்ச்சல் எதுவும் இல்லை').danger_signs, [], 'Tamil negation with filler word');
  eq(pp('bleeding not stopping').danger_signs, ['Bleeding'], '"not stopping" is still a danger sign');
  eq(pp('மீனா ஏழாவது மாசம்').pregnancy_month, 7, 'Tamil spoken மாசம்');
  eq(pp('மீனா ஏழாம் மாதம்').pregnancy_month, 7, 'Tamil -ஆம் ordinal');
  eq(pp('குழந்தை 10 நாட்கள்').baby_age, '10 days', 'Tamil plural days, baby word first');
  eq(pp('बच्चा 10 दिन').baby_age, '10 days', 'Hindi baby age without का/की');
  const kid = pp('குழந்தை 7 மாசம்');
  eq([kid.pregnancy_month, kid.baby_age, kid.category], [null, '7 months', 'child'], 'Tamil 7-month-old baby is not pregnancy month 7');
  eq(pp('अगली विज़िट कल।').next_visit_date, '2026-11-29', 'Hindi कल with danda');
  eq(pp('இன்றைக்கு யார்').intent, 'due_today', 'Tamil இன்றைக்கு யார் query');
  eq(pp('next visit sani').next_visit_date, '2026-12-05', 'Tanglish sani = Saturday');
})();

// Regression tests: accuracy sweep (names with suffixes, Hinglish, similar names)
(function () {
  const eq = (a, b, label) => { assert.deepStrictEqual(a, b, label); console.log('✓ ' + label); };
  const ppl = [{ id: 'b1', name: 'Meena S', aliases: ['மீனா', 'मीना'] }, { id: 'b2', name: 'Pooja Yadav', aliases: ['பூஜா', 'पूजा'] }];
  eq(P.matchName('மீனாவுக்கு பிபி பார்த்தேன்', ppl).beneficiary.name, 'Meena S', 'Tamil name with case suffix');
  eq(P.matchName('Reena fifth month', ppl).status, 'new', '"Reena" is not "Meena"');
  eq(P.matchName('नई मरीज़ रीना तीसरा महीना', ppl).name, 'रीना', 'Hindi new patient "रीना" is not "मीना"');
  eq(P.parse('Pooja eight month BP 140 by 90', { today }).pregnancy_month, 8, 'cardinal "eight month"');
  eq(P.parse('Pooja ka BP 130 by 80 hai, nauva mahina', { today }).pregnancy_month, 9, 'Hinglish nauva mahina');
  eq(P.parse('agli visit kal', { today }).next_visit_date, '2026-11-29', 'Hinglish kal = tomorrow');
  eq(P.parse('சுனிதா ரத்தப்போக்கு இருக்கு தலைவலி இருக்கு', { today }).danger_signs, ['Bleeding', 'Severe headache'], 'Tamil தலைவலி');
  eq(P.parse('அடுத்த வருகை ஒரு வாரம் கழித்து', { today }).next_visit_date, '2026-12-05', 'Tamil ஒரு வாரம் கழித்து');
})();

// Demo test cases: 2 patients per language (same sentences as the sample buttons in index.html)
(function () {
  const ppl = [
    { id: 'b1', name: 'Meena S', aliases: ['மீனா', 'मीना'] }, { id: 'b2', name: 'Kavya', aliases: ['காவ்யா', 'काव्या'] },
    { id: 'b3', name: 'Sunita Devi', aliases: ['சுனிதா', 'सुनीता'] }, { id: 'b4', name: 'Pooja Yadav', aliases: ['பூஜா', 'पूजा'] },
    { id: 'b5', name: 'Priya K', aliases: ['பிரியா', 'प्रिया'] }, { id: 'b6', name: 'Priya M', aliases: ['பிரியா', 'प्रिया'] },
  ];
  const mon = new Date(2026, 10, 30); // Monday 30 Nov 2026
  const cases = [
    ['தமிழ் · Meena', 'மீனா ஏழாவது மாசம் பிபி 120 பை 80 இரும்பு மாத்திரை கொடுத்தேன் அடுத்த வருகை செவ்வாய்',
      { name: 'Meena S', category: 'pregnant', pregnancy_month: 7, bp: '120/80', medicines: ['Iron (IFA) tablets'], danger_signs: [], next_visit_date: '2026-12-01' }],
    ['தமிழ் · Kavya', 'காவ்யா குழந்தை 9 மாசம் எடை பார்த்தேன் அடுத்த வருகை அடுத்த வாரம்',
      { name: 'Kavya', category: 'child', pregnancy_month: null, baby_age: '9 months', checks: ['Weight'], next_visit_date: '2026-12-07' }],
    ['हिन्दी · Pooja', 'पूजा नौवां महीना बीपी 130 बटा 85 आयरन दिया अगली विज़िट शुक्रवार',
      { name: 'Pooja Yadav', category: 'pregnant', pregnancy_month: 9, bp: '130/85', medicines: ['Iron (IFA) tablets'], next_visit_date: '2026-12-04' }],
    ['हिन्दी · Sunita', 'सुनीता पांचवां महीना खून बह रहा है तेज़ सिरदर्द अगली विज़िट कल',
      { name: 'Sunita Devi', category: 'pregnant', pregnancy_month: 5, danger_signs: ['Bleeding', 'Severe headache'], next_visit_date: '2026-12-01' }],
    ['English · Priya K', 'Priya K, eighth month, BP 124 by 82, calcium given, next visit Friday',
      { name: 'Priya K', category: 'pregnant', pregnancy_month: 8, bp: '124/82', medicines: ['Calcium'], next_visit_date: '2026-12-04' }],
    ['English · Priya M', 'Priya M, baby 10 days old, weight checked, BCG given, next visit in 7 days',
      { name: 'Priya M', category: 'newborn', baby_age: '10 days', medicines: ['BCG vaccine'], next_visit_date: '2026-12-07' }],
  ];
  for (const [label, s, want] of cases) {
    const r = P.parse(s, { today: mon });
    const m = P.matchName(s, ppl);
    assert.strictEqual(m.status, 'match', label + ' name status');
    const got = { ...r, name: m.beneficiary.name };
    for (const k of Object.keys(want)) assert.deepStrictEqual(got[k], want[k], `${label}: ${k}`);
    console.log('✓ demo case ' + label);
  }
})();
