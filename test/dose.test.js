const test = require('node:test');
const assert = require('node:assert');
const D = require('../public/dose.js');
const { BRANDS, RULES, SALTS } = require('../public/data.js');

const rules = r => r.findings.map(f => f.rule);

test('Hinglish: paracetamol stacked over 4 g, NSAID with BP tablet and aspirin', () => {
  const r = D.analyse('Papa subah Telma 40 aur Thyronorm lete hain, raat ko Ecosprin 75. Kal doctor ne bukhar ke liye Dolo 650 har 6 ghante diya, Combiflam teen baar, aur raat ko ek Crocin bhi', 'en');
  assert.strictEqual(r.person, 'Papa');
  assert.deepStrictEqual(r.items.map(i => i.name), ['Telma 40', 'Thyronorm 50', 'Ecosprin 75', 'Dolo 650', 'Combiflam', 'Crocin 500']);
  assert.ok(rules(r).includes('paracetamol_max'));
  assert.ok(rules(r).includes('dup_salt'));
  assert.ok(rules(r).includes('ibuprofen_aspirin'));
  assert.ok(rules(r).includes('nsaid_raas'));
  assert.strictEqual(r.level, 'stop');
});

test('Hindi (Devanagari): triple whammy and thyroid/calcium timing', () => {
  const r = D.analyse('पापा सुबह थायरोनॉर्म खाली पेट और शेलकैल लेते हैं, टेल्मा एच और डायटोर भी, और घुटने के दर्द के लिए ज़ीरोडोल पी दिन में दो बार', 'hi');
  assert.ok(rules(r).includes('nsaid_raas_diuretic'));
  assert.ok(!rules(r).includes('nsaid_raas'), 'triple whammy replaces the pair warning');
  assert.ok(rules(r).includes('levo_cation'));
  const after = r.schedule.find(s => s.slot === 'afternoon');
  assert.ok(after && after.items.some(i => i.name.startsWith('Shelcal')), 'calcium moved 4 h from thyroid');
});

test('Bengali: clarithromycin + atorvastatin, clopidogrel + omeprazole', () => {
  const r = D.analyse('মা সকালে ক্লোপিলেট আর ওমেজ খান, রাতে অ্যাটরভা, আর এখন ক্ল্যারিবিড দিয়েছে', 'bn');
  assert.strictEqual(r.person, 'Maa');
  assert.ok(rules(r).includes('clarithro_statin'));
  assert.ok(rules(r).includes('clopidogrel_ppi'));
});

test('stop-level pairs', () => {
  assert.ok(rules(D.analyse('Sorbitrate leta hoon, aaj Manforce 50 lena hai')).includes('nitrate_pde5'));
  assert.ok(rules(D.analyse('Nexito 10 raat ko, dard ke liye Ultracet 1-0-1')).includes('tramadol_serotonin'));
  assert.ok(rules(D.analyse('Ultracet aur kabhi kabhi Alprax')).includes('benzo_opioid'));
  assert.ok(rules(D.analyse('Metrogyl 400 teen baar, aur weekend pe daaru')).includes('metronidazole_alcohol'));
  assert.ok(rules(D.analyse('Deriphyllin roz, ab Ciplox 500 mila')).includes('cipro_theo'));
  assert.ok(rules(D.analyse('Warf 5 leti hain aur Brufen')).includes('nsaid_bleed'));
});

test('same NSAID in two brands is a duplicate, not a second NSAID warning', () => {
  const r = D.analyse('Brufen 400 aur Combiflam');
  assert.ok(rules(r).includes('dup_salt'));
  assert.ok(!rules(r).includes('nsaid_nsaid'));
  assert.ok(rules(D.analyse('Voveran 50 aur Brufen')).includes('nsaid_nsaid'));
});

test('no false alarms on safe lists and everyday words', () => {
  const r = D.analyse('Glycomet 500 subah shaam, Amlong 5 subah, Atorva 10 raat ko');
  assert.strictEqual(r.findings.length, 0);
  assert.strictEqual(r.level, 'clear');
  assert.strictEqual(D.analyse('pan masala khaya aur do glass paani piya').items.length, 0);
});

test('spoken strength overrides brand default; 1-0-1 means twice a day', () => {
  const r = D.analyse('Telma 80 subah, Dolo 1-0-1');
  assert.strictEqual(r.items[0].name, 'Telma 80');
  assert.strictEqual(r.items[0].salts[0].mg, 80);
  assert.strictEqual(r.items[1].perDay, 2);
});

test('misspelt and vague names', () => {
  assert.strictEqual(D.analyse('ecospirin roz').items[0].name, 'Ecosprin 75');
  const v = D.analyse('Glycomet aur BP ki goli');
  assert.deepStrictEqual(v.unresolved.map(u => u.kind), ['bp']);
});

test('every rule has a source and text in three languages', () => {
  for (const r of RULES) {
    assert.ok(r.source && /^https:\/\//.test(r.source.url) && r.source.title, r.id);
    for (const l of ['en', 'hi', 'bn']) { assert.ok(r.text[l], r.id + ' text ' + l); assert.ok(r.action[l], r.id + ' action ' + l); }
  }
  for (const b of BRANDS) for (const [id] of b.salts) assert.ok(SALTS[id], b.name + ' -> ' + id);
});

test('deterministic', () => {
  const t = 'Dolo 650 teen baar aur Combiflam';
  assert.deepStrictEqual(D.analyse(t), D.analyse(t));
});

test('filler words before a brand ("uh Telma 40") do not change which brand is heard', () => {
  const r = D.analyse('papa takes uh Telma 40 in the morning, umm Dytor 10', 'en');
  assert.deepStrictEqual(r.items.map(i => i.name).sort(), ['Dytor 10', 'Telma 40']);
});

test('warfarin with metronidazole is a stop', () => {
  const r = D.analyse('पापा Warfarin 2 mg tablet daily लेते हैं। Doctor ने Metronidazole 400, 3 times करके prescribe किया है।', 'hi');
  assert.ok(r.findings.some(f => f.rule === 'warfarin_boost' && f.severity === 'stop'));
});

test('v2 class rules: one rule covers many pairs, and high-risk medicines are never cleared unchecked', () => {
  const rules = x => D.analyse(x, 'en').findings.map(f => f.rule);
  assert.ok(rules('Warf 5 roz, Forcan 150 ek baar').includes('warfarin_boost'));
  assert.ok(rules('Lanoxin 0.25 aur Cordarone 200').includes('digoxin_raise'));
  assert.ok(rules('Licab 300 aur Brufen 400').includes('lithium_raise'));
  assert.ok(rules('Folitrax 7.5 aur Septran DS').includes('methotrexate_tox'));
  const r = D.analyse('Warf 5 raat ko aur Pan 40 subah', 'en');
  assert.notStrictEqual(r.level, 'clear');
  assert.ok(r.findings.some(f => f.rule === 'high_risk_unchecked'));
  assert.strictEqual(D.analyse('Metrogyl 400, 3 times', 'en').items[0].perDay, 3);
  assert.strictEqual(D.analyse('Pan 40 daily', 'en').items[0].perDay, 1);
});

test('a described tablet lists candidates to confirm and can only raise a possible clash, never clear one', () => {
  const r = D.analyse('Papa khoon patla karne wali goli lete hain, aur dard me Brufen 400', 'en');
  assert.ok(r.unresolved[0].candidates.includes('Warf 5'));
  const f = r.findings.find(x => x.rule === 'nsaid_bleed');
  assert.ok(f && f.possible && f.severity === 'caution' && /^Possible: /.test(f.text));
});

test('spoken self-corrections replace the medicine, "sorry, forgot" adds one', () => {
  const names = t => D.analyse(t, 'en').items.map(i => i.name);
  assert.deepStrictEqual(names('papa takes Telma 40 in the morning, no no sorry Telma H, and Dytor 10'), ['Telma H', 'Dytor 10']);
  assert.deepStrictEqual(D.analyse('मम्मी Telma 40 सुबह, नहीं नहीं Telma H', 'hi').items.map(i => i.name + ':' + i.slots), ['Telma H:morning']);
  assert.deepStrictEqual(names('Dolo 650 sorry Crocin 650 raat ko'), ['Crocin 650']);
  assert.deepStrictEqual(names('Telma 40, sorry bhool gaya, Dolo 650 bhi'), ['Telma 40', 'Dolo 650']);
});
