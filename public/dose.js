/* OnionDose engine: dictated text -> medicines -> salts -> clashes -> safe daily schedule.
 * Input is whatever Wispr Flow typed: Hinglish, Hindi (Devanagari), Bengali or English.
 * Deterministic. No model, no network, no key. Every finding carries the rule and source behind it.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./data.js'));
  else root.OnionDose = factory(root.DoseData);
})(typeof self !== 'undefined' ? self : this, function (DATA) {
  'use strict';
  const { SALTS, BRANDS, RULES, TIMING } = DATA;
  // Optional DDInter index built by tools/build-ddinter.js (window.DoseDDI in the browser).
  const DDI = (typeof module === 'object' && module.exports) ? (() => { try { return require('./ddinter.js'); } catch (e) { return null; } })() : (typeof self !== 'undefined' ? self.DoseDDI : null);

  /* ---------- text normalisation ---------- */
  const DIGITS = { '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
    '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' };
  function norm(s) {
    return String(s || '').normalize('NFC').toLowerCase()
      .replace(/[०-९০-৯]/g, d => DIGITS[d])
      .replace(/़/g, '')                       // nukta
      .replace(/(\d)\s*(mg|एमजी|মিগ্রা)\b/g, '$1')
      .replace(/(\d)-(\d)-(\d)/g, '$1_$2_$3')       // keep 1-0-1 dosing as one token
      .replace(/[“”"'‘’(),;:!?।॥]/g, ' , ')
      .replace(/\.(?!\d)/g, ' , ')
      .replace(/[\-/]/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }

  // Consonant skeleton so "Telma", "telmaa", "टेल्मा" and "টেলমা" compare equal.
  const DEV = { 'क': 'k', 'ख': 'k', 'ग': 'g', 'घ': 'g', 'च': 'c', 'छ': 'c', 'ज': 'j', 'झ': 'j', 'ट': 't', 'ठ': 't', 'ड': 'd', 'ढ': 'd', 'ण': 'n', 'त': 't', 'थ': 't', 'द': 'd', 'ध': 'd', 'न': 'n',
    'प': 'p', 'फ': 'f', 'ब': 'b', 'भ': 'b', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'b', 'श': 's', 'ष': 's', 'स': 's', 'ह': '', 'ं': 'n', 'ँ': 'n', 'क्ष': 'ks',
    'অ': '', 'ক': 'k', 'খ': 'k', 'গ': 'g', 'ঘ': 'g', 'চ': 'c', 'ছ': 'c', 'জ': 'j', 'ঝ': 'j', 'ট': 't', 'ঠ': 't', 'ড': 'd', 'ঢ': 'd', 'ণ': 'n', 'ত': 't', 'থ': 't', 'দ': 'd', 'ধ': 'd', 'ন': 'n',
    'প': 'p', 'ফ': 'f', 'ব': 'b', 'ভ': 'b', 'ম': 'm', 'য': 'j', 'র': 'r', 'ল': 'l', 'শ': 's', 'ষ': 's', 'স': 's', 'হ': '', 'ং': 'n', 'ঁ': 'n', 'য়': 'y', 'ড়': 'r', 'ঢ়': 'r' };
  function skeleton(s) {
    let out = '';
    for (const ch of String(s).replace(/\u09cd\u09af/g, '').replace(/\u094d\u092f/g, 'y')) {
      if (DEV[ch] !== undefined) out += DEV[ch];
      else if (/[a-z0-9]/.test(ch)) out += ch;
    }
    return out
      .replace(/ph/g, 'f').replace(/[wv]/g, 'b').replace(/z/g, 'j').replace(/q/g, 'k').replace(/x/g, 'ks')
      .replace(/ch/g, 'c').replace(/sh/g, 's').replace(/[kgtdbp]h/g, m => m[0])
      .replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k')
      .replace(/[aeiouyh]/g, '')
      .replace(/(.)\1+/g, '$1');
  }

  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }

  /* ---------- lexicon ---------- */
  // Each entry: { phrase (normalised), words, skel, item: {type:'brand'|'salt', ref} }
  const LEX = [];
  const add = (phrase, item, strict) => {
    const p = norm(phrase); if (!p) return;
    LEX.push({ phrase: p, words: p.split(' ').length, skel: skeleton(p.replace(/\s/g, '')), item, strict: !!strict });
  };
  BRANDS.forEach((b, i) => {
    add(b.name, { type: 'brand', ref: i });
    b.also.forEach(a => add(a, { type: 'brand', ref: i }, a === 'pan' || a.length <= 3));
  });
  Object.entries(SALTS).forEach(([id, s]) => {
    [s.name, s.hi, s.bn].concat(s.also || []).forEach(a => add(a, { type: 'salt', ref: id }, a.length <= 4));
  });
  LEX.sort((a, b) => b.words - a.words || b.phrase.length - a.phrase.length);
  const MAXW = Math.max(...LEX.map(l => l.words));

  // Words that never start a medicine name (avoid "do" = two, "pan" = betel leaf, etc.)
  const STOP = new Set(['do', 'aur', 'and', 'ka', 'ki', 'ke', 'ko', 'se', 'me', 'mein', 'hai', 'hain', 'the', 'a', 'is', 'of', 'to', 'in', 'on', 'at', 'baar', 'bar', 'din', 'goli', 'tablet', 'subah', 'raat', 'shaam',
    'uh', 'um', 'umm', 'hmm', 'er', 'erm', 'so', 'okay', 'ok', 'acha', 'achha', 'matlab', 'woh', 'wo',
    'और', 'की', 'का', 'के', 'को', 'से', 'में', 'है', 'हैं', 'আর', 'এবং', 'ও', 'কে', 'থেকে']);

  function matchAt(tokens, i) {
    if (STOP.has(tokens[i])) return null;
    for (let w = Math.min(MAXW, tokens.length - i); w >= 1; w--) {
      const cand = tokens.slice(i, i + w).join(' ');
      const cs = skeleton(cand.replace(/\s/g, ''));
      for (const l of LEX) {
        if (l.words !== w) continue;
        if (l.phrase === cand) return { l, w, how: 'exact' };
      }
      for (const l of LEX) {
        if (l.words !== w || l.strict) continue;
        if (l.skel.length >= 3 && cs === l.skel) return { l, w, how: 'sound' };
        if (/^[a-z ]+$/.test(cand) && cand.length >= 5 && l.phrase.length >= 5 && lev(cand, l.phrase) <= 1) return { l, w, how: 'spelling' };
      }
    }
    return null;
  }

  /* ---------- dosing words ---------- */
  const SLOT_WORDS = [
    ['wake', ['khali pet', 'khaali pet', 'empty stomach', 'ख़ाली पेट', 'खाली पेट', 'খালি পেটে', 'খালি পেট', 'uthte hi', 'उठते ही']],
    ['morning', ['subah', 'subha', 'morning', 'सुबह', 'সকালে', 'সকাল', 'nashte', 'breakfast', 'नाश्ते', 'জলখাবার']],
    ['afternoon', ['dopahar', 'dophar', 'lunch', 'afternoon', 'दोपहर', 'দুপুরে', 'দুপুর']],
    ['evening', ['shaam', 'sham', 'evening', 'शाम', 'সন্ধ্যায়', 'সন্ধ্যা', 'বিকেলে']],
    ['night', ['raat', 'rat ko', 'night', 'bedtime', 'sone se pehle', 'रात', 'सोने से पहले', 'রাতে', 'রাত', 'dinner', 'ঘুমের আগে']]
  ];
  const FREQ_WORDS = [
    [4, ['char baar', 'chaar baar', '4 baar', 'four times', 'चार बार', 'চারবার', 'চার বার', 'har 6 ghante', 'every 6 hours', 'हर 6 घंटे', 'qid']],
    [3, ['teen baar', 'tin baar', '3 baar', '3 times', '3 time', 'teen times', 'तीन टाइम', '3 टाइम', 'three times', 'thrice', 'तीन बार', 'তিনবার', 'তিন বার', 'har 8 ghante', 'every 8 hours', 'हर 8 घंटे', 'tds', 'tid']],
    [2, ['do baar', '2 baar', 'twice', 'two times', 'दो बार', 'দুবার', 'দু বার', 'দুই বার', 'subah shaam', 'subah aur shaam', 'subah aur raat', 'सुबह शाम', 'सुबह और शाम', 'सुबह और रात', 'morning and night', 'morning and evening', 'সকাল বিকেল', 'সকালে আর রাতে', 'bd', 'bid']],
    [1, ['ek baar', 'once', 'एक बार', 'একবার', 'od', 'roz ek', 'daily', 'once daily', 'once a day', 'every day', 'roz', 'rozana', 'रोज़', 'रोज', 'रोजाना', 'प्रतिदिन', 'রোজ', 'প্রতিদিন']]
  ];
  const PRN_WORDS = ['jab dard', 'jab zarurat', 'sos', 'if needed', 'when needed', 'as needed', 'जब दर्द', 'जरूरत पड़ने', 'দরকার হলে', 'ব্যথা হলে'];
  const VAGUE = [
    ['bp', ['bp ki goli', 'bp ki dawai', 'bp wali', 'pressure ki goli', 'बीपी की गोली', 'बीपी की दवा', 'प्रेशर की गोली', 'প্রেশারের ওষুধ', 'bp tablet', 'blood pressure tablet']],
    ['sugar', ['sugar ki goli', 'sugar ki dawai', 'sugar wali', 'शुगर की गोली', 'शुगर की दवा', 'সুগারের ওষুধ', 'diabetes tablet']],
    ['gas', ['gas ki goli', 'gas ki dawai', 'गैस की गोली', 'গ্যাসের ওষুধ', 'acidity tablet']],
    ['sleep', ['neend ki goli', 'नींद की गोली', 'ঘুমের ওষুধ', 'sleeping pill']],
    ['pain', ['dard ki goli', 'dard ki dawai', 'दर्द की गोली', 'দর্দের ওষুধ', 'ব্যথার ওষুধ', 'painkiller']],
    ['heart', ['dil ki goli', 'heart ki goli', 'दिल की गोली', 'হার্টের ওষুধ']],
    ['thyroid', ['thyroid ki goli', 'थायरॉइड की गोली', 'থাইরয়েডের ওষুধ']],
    ['thinner', ['khoon patla', 'khoon patla karne', 'blood thinner', 'खून पतला', 'ख़ून पतला', 'রক্ত পাতলা']]
  ];
  /* The understanding layer for vague names: what a described tablet could be. Used only to (a) list candidates
     for the family to confirm from the strip and (b) warn "possible clash" with what else was said. Never to clear. */
  const KIND_CLS = { bp: ['raas', 'diuretic', 'ccb'], sugar: ['sulfonylurea', 'metformin', 'insulin'], gas: ['ppi', 'cation'], sleep: ['benzo'],
    pain: ['nsaid', 'analgesic'], heart: ['antiplatelet', 'nitrate', 'digoxin', 'antiarrhythmic', 'anticoagulant'], thyroid: ['thyroid'], thinner: ['anticoagulant', 'antiplatelet'] };
  const KIND_LABEL = { bp: 'BP tablet', sugar: 'sugar tablet', gas: 'gas tablet', sleep: 'sleeping tablet', pain: 'painkiller', heart: 'heart tablet', thyroid: 'thyroid tablet', thinner: 'blood thinner' };
  function candidates(kind) {
    const cls = KIND_CLS[kind] || [];
    return BRANDS.filter(b => b.salts.some(([id]) => SALTS[id] && SALTS[id].cls.some(c => cls.includes(c)))).map(b => b.name);
  }
  const PEOPLE = [['Papa', ['papa', 'पापा', 'বাবা', 'পাপা', 'baba', 'father', 'dad']], ['Maa', ['mummy', 'mumma', 'maa', 'mom', 'mother', 'मम्मी', 'माँ', 'মা']], ['Dadi', ['dadi', 'दादी', 'ঠাকুমা']],
    ['Dada', ['dadaji', 'दादा', 'দাদু']], ['Nani', ['nani', 'नानी', 'দিদিমা']]];

  const has = (seg, list) => list.some(w => (' ' + seg + ' ').includes(' ' + norm(w) + ' '));

  function segmentFreq(seg) {
    const m = seg.match(/\b(\d)_(\d)_(\d)\b/);
    if (m) return { perDay: +m[1] + +m[2] + +m[3], slots: [+m[1] ? 'morning' : null, +m[2] ? 'afternoon' : null, +m[3] ? 'night' : null].filter(Boolean), how: m[0].replace(/_/g, '-') };
    for (const [n, words] of FREQ_WORDS) if (has(seg, words)) return { perDay: n, how: 'said' };
    return null;
  }
  function segmentSlots(seg) { return SLOT_WORDS.filter(([, w]) => has(seg, w)).map(([s]) => s); }
  function pillsPerDose(seg) {
    const m = seg.match(/\b(2|3|do|two|दो|দুটো|দুটি)\s+(goli|golis|tablet|tablets|गोली|गोलियाँ|ট্যাবলেট|বড়ি)/);
    return m ? (/\d/.test(m[1]) ? +m[1] : 2) : 1;
  }


  /* ---------- how a tablet looks and when to take it with food (said by the family) ---------- */
  const LOOK_WORDS = {
    colour: [
      ['white', ['white', 'safed', 'safeed', 'safaid', 'सफेद', 'সাদা']],
      ['yellow', ['yellow', 'peeli', 'peela', 'pili', 'पीली', 'पीला', 'হলুদ']],
      ['pink', ['pink', 'gulabi', 'गुलाबी', 'গোলাপি']],
      ['orange', ['orange', 'narangi', 'नारंगी', 'কমলা']],
      ['red', ['red', 'laal', 'lal', 'लाल', 'লাল']],
      ['blue', ['blue', 'neeli', 'nili', 'नीली', 'নীল']],
      ['green', ['green', 'hari', 'हरी', 'সবুজ']],
      ['brown', ['brown', 'bhuri', 'भूरी', 'বাদামি']]
    ],
    shape: [
      ['round', ['round', 'gol', 'गोल', 'গোল']],
      ['long', ['long', 'oval', 'lambi', 'lamba', 'लंबी', 'लम्बी', 'লম্বা']],
      ['capsule', ['capsule', 'kapsul', 'कैप्सूल', 'ক্যাপসুল']]
    ],
    size: [
      ['small', ['small', 'chhoti', 'choti', 'chota', 'छोटी', 'छोटा', 'ছোট']],
      ['big', ['big', 'badi', 'bada', 'बड़ी', 'बड़ा', 'बडी', 'বড়']]
    ],
    food: [
      ['before', ['khane se pehle', 'khane se pahle', 'before food', 'before meal', 'before meals', 'खाने से पहले', 'খাবার আগে', 'খাওয়ার আগে', 'ভাতের আগে']],
      ['after', ['khane ke baad', 'khane ke bad', 'after food', 'after meal', 'after meals', 'खाने के बाद', 'খাবার পরে', 'খাওয়ার পরে', 'ভাতের পরে']]
    ]
  };
  function looksOf(seg) {
    const out = {};
    for (const k of Object.keys(LOOK_WORDS)) for (const [v, words] of LOOK_WORDS[k]) if (has(seg, words)) { out[k] = v; break; }
    return out;
  }

  /* ---------- parse ---------- */
  function parse(text) {
    const n = norm(text);
    // Segments: split on commas, full stops, "aur/and/और/আর" so timing words attach to the nearest medicine.
    // Clauses split on commas and full stops; inside a clause, "aur/and/और/আর" separates medicines
    // that share the clause's timing words ("Combiflam aur Dolo din me teen baar").
    const segs = [], clauseOf = [];
    n.split(/\s*,\s*|\n+/).map(s => s.trim()).filter(Boolean).forEach((cl, ci) => {
      cl.split(/\s+(?:aur|and|phir|then|और|फिर|আর|এবং|তারপর)\s+/).map(s => s.trim()).filter(Boolean).forEach(sg => { segs.push(sg); clauseOf.push(cl); });
    });
    const items = [], unresolved = [], itemSeg = [];
    let person = null;
    for (const [label, words] of PEOPLE) if (has(n, words)) { person = label; break; }
    let alcohol = false;

    segs.forEach((seg, si) => {
      const tokens = seg.split(' ');
      const found = [];
      for (let i = 0; i < tokens.length;) {
        const m = matchAt(tokens, i);
        if (!m) { i++; continue; }
        let strength = null;
        const nxt = tokens[i + m.w];
        if (nxt && /^\d+(\.\d+)?$/.test(nxt) && +nxt > 0 && +nxt < 2000) strength = +nxt;
        found.push({ m, strength, pos: i, said: tokens.slice(i, i + m.w + (strength ? 1 : 0)).join(' ') });
        i += m.w + (strength ? 1 : 0);
      }
      const cl = clauseOf[si];
      // "Metronidazole 400, 3 times": how often can come in the next clause when that clause names no medicine.
      const nx = segs[si + 1], tail = nx && !medIn(nx) ? nx : '';
      const freq = segmentFreq(seg) || segmentFreq(cl) || (tail ? segmentFreq(tail) : null);
      let slots = segmentSlots(seg).length ? segmentSlots(seg) : segmentSlots(cl);
      if (!slots.length && tail) slots = segmentSlots(tail);
      const pills = pillsPerDose(seg), prn = has(seg, PRN_WORDS) || has(cl, PRN_WORDS);
      // Self-corrections: "Telma 40, no no sorry Telma H" means Telma H only. A correction word before a medicine
      // cancels the medicine said just before it (in this segment, or the last one from the segment before).
      for (let j = found.length - 1; j > 0; j--) if (corrected(tokens, found[j - 1].pos + 1, found[j].pos) && !ADDING.test(tokens.slice(found[j - 1].pos + 1, found[j].pos).join(' '))) found.splice(j - 1, 1);
      if (found.length && corrected(tokens, 0, found[0].pos) && items.length && itemSeg[itemSeg.length - 1] >= si - 2 && !ADDING.test(seg)) {
        const gone = items.pop(); itemSeg.pop();
        if (!slots.length && gone.slots.length) slots = gone.slots.slice();
      }
      for (const f of found) {
        if (f.m.l.item.type === 'salt' && f.m.l.item.ref === 'alcohol') { alcohol = true; continue; }
        items.push(Object.assign(makeItem(f, { freq, slots, pills, prn }), { looks: looksOf(seg) })); itemSeg.push(si);
      }
      if (!found.length) for (const [kind, words] of VAGUE) if (has(seg, words)) unresolved.push({ kind, said: seg, candidates: candidates(kind).slice(0, 6) });
    });
    // The same product said twice ("Dolo subah ... Dolo raat") is one product taken more often.
    const merged = [];
    for (const it of items) {
      const prev = merged.find(m => m.key === it.key);
      if (prev) { prev.slots = Array.from(new Set(prev.slots.concat(it.slots))); prev.perDay = Math.max(prev.perDay || 0, it.perDay || 0, prev.slots.length) || null; prev.said += ' · ' + it.said; prev.looks = Object.assign({}, it.looks, prev.looks); }
      else merged.push(it);
    }
    return { items: merged, unresolved, person, alcohol, normalised: n };
  }

  const CORRECTION = /(^| )(sorry|i mean|i meant|no no|nahi nahi|nahin nahin|नहीं नहीं|नहीं सॉरी|सॉरी|না না|সরি|ভুল বললাম)( |$)/;
  const ADDING = /(^| )(bhool|bhul|bhoola|forgot|also|bhi|भूल|भी|ভুলে|ও)( |$)/;
  function corrected(tokens, from, to) { return from < to && CORRECTION.test(tokens.slice(from, to).join(' ')); }
  function medIn(seg) { const t = seg.split(' '); for (let i = 0; i < t.length; i++) if (matchAt(t, i)) return true; return false; }

  function makeItem(f, ctx) {
    const { item } = f.m.l;
    let name, salts;
    if (item.type === 'brand') {
      const b = BRANDS[item.ref];
      name = b.name;
      salts = b.salts.map(([id, mg]) => ({ id, mg }));
      // Spoken strength overrides for single-salt brands ("Telma 80", "Dolo 500").
      if (f.strength && salts.length === 1 && f.strength !== salts[0].mg) {
        salts = [{ id: salts[0].id, mg: f.strength }];
        name = b.name.replace(/\s[\d.]+$/, '') + ' ' + f.strength;
      }
    } else {
      name = SALTS[item.ref].name + (f.strength ? ' ' + f.strength : '');
      salts = [{ id: item.ref, mg: f.strength || null }];
    }
    const daySlots = new Set(ctx.slots.map(s => s === 'wake' ? 'morning' : s));
    const perDay = ctx.freq ? ctx.freq.perDay : (daySlots.size ? daySlots.size : null);
    const slots = ctx.freq && ctx.freq.slots ? ctx.freq.slots : ctx.slots;
    return { key: name.toLowerCase(), name, said: f.said, how: f.m.how, salts, perDay, slots, pills: ctx.pills, prn: ctx.prn,
      classes: Array.from(new Set(salts.flatMap(s => (SALTS[s.id] ? SALTS[s.id].cls : []).concat([s.id])))) };
  }

  /* ---------- checks ---------- */
  const fmt = (t, v) => t.replace(/\{(\w+)\}/g, (_, k) => v[k] != null ? v[k] : '');
  const saltName = (id, lang) => (SALTS[id] && (SALTS[id][lang] || SALTS[id].name)) || id;

  function check(parsed, lang) {
    lang = lang || 'en';
    const items = parsed.items.slice();
    if (parsed.alcohol) items.push({ key: 'alcohol', name: 'Alcohol', salts: [{ id: 'alcohol', mg: null }], classes: ['alcohol'], virtual: true });
    const findings = [];
    const fired = new Set();

    // 1. Same salt in two products
    const bySalt = {};
    items.forEach(it => it.salts.forEach(s => { if (s.id !== 'alcohol') (bySalt[s.id] = bySalt[s.id] || []).push(it); }));
    for (const [salt, list] of Object.entries(bySalt)) {
      if (list.length < 2) continue;
      const r = RULES.find(x => x.id === 'dup_salt');
      findings.push(finding(r, lang, { salt: saltName(salt, lang), list: list.map(i => i.name).join(lang === 'en' ? ', ' : ', ') }, list.map(i => i.name), salt, { salt: saltName(salt, 'en') }));
      fired.add('dup_salt');
    }

    // 2. Daily paracetamol total
    const pr = RULES.find(x => x.id === 'paracetamol_max');
    const pItems = bySalt.paracetamol || [];
    if (pItems.length) {
      let perDose = 0, daily = 0, known = true;
      pItems.forEach(it => {
        const mg = it.salts.find(s => s.id === 'paracetamol').mg || 0;
        perDose += mg * (it.pills || 1);
        // When how-often was not said, count one dose a day: the total is then a floor, never a guess upward.
        daily += mg * (it.pills || 1) * (it.perDay || 1);
        if (!it.perDay) known = false;
      });
      const assumed = !known;
      const total = daily;
      if (total > SALTS.paracetamol.maxDailyMg) {
        const f = finding(pr, lang, { total: Math.round(total).toLocaleString('en-IN') }, pItems.map(i => i.name), 'paracetamol');
        f.assumed = assumed; f.perDose = perDose;
        findings.push(f); fired.add('paracetamol_max');
      }
    }

    // 3. Class / salt pair rules
    const units = [];
    items.forEach(it => it.salts.forEach(s => units.push({ it, salt: s.id, tags: new Set([s.id].concat(SALTS[s.id] ? SALTS[s.id].cls : [])) })));
    for (const r of RULES) {
      if (!r.when) continue;
      if (r.unless && r.unless.some(u => fired.has(u))) continue;
      for (const pat of r.when) {
        const hit = assign(pat, units);
        if (hit) {
          const v = { a: hit[0].it.name, b: hit[1].it.name, c: hit[2] ? hit[2].it.name : '' };
          findings.push(finding(r, lang, v, hit.map(h => h.it.name)));
          fired.add(r.id);
          break;
        }
      }
    }
    // 3b. A vague tablet ("khoon patla karne wali goli") could be any of its kind: flag a possible clash, never a clear.
    (parsed.unresolved || []).forEach(u => {
      const cls = KIND_CLS[u.kind]; if (!cls) return;
      const vit = { name: (KIND_LABEL[u.kind] || u.kind) + ' (name not said)', virtual: true, salts: [] };
      const vu = cls.map(c => ({ it: vit, salt: null, tags: new Set([c]) }));
      for (const r of RULES) {
        if (!r.when || fired.has(r.id) || r.severity === 'timing') continue;
        for (const pat of r.when) {
          const hit = assign(pat, units.concat(vu));
          if (hit && hit.some(h => h.it === vit)) {
            const f = finding(r, lang, { a: hit[0].it.name, b: hit[1].it.name, c: hit[2] ? hit[2].it.name : '' }, hit.map(h => h.it.name));
            f.possible = true; f.severity = 'caution'; f.text = ({ en: 'Possible: ', hi: 'संभव: ', bn: 'সম্ভাব্য: ' }[lang] || 'Possible: ') + f.text; findings.push(f); fired.add(r.id); break;
          }
        }
      }
    });
    // 3c. Pairs no OnionDose rule covers: if the DDInter database rates them Major, say so (with its source).
    if (DDI && DDI.pairs) {
      const dr = RULES.find(x => x.id === 'ddinter_major');
      const real = items.filter(i => !i.virtual);
      for (let i = 0; i < real.length; i++) for (let j = i + 1; j < real.length; j++) {
        const A = real[i], Bi = real[j];
        if (findings.some(f => f.items.includes(A.name) && f.items.includes(Bi.name))) continue;
        const major = A.salts.some(x => Bi.salts.some(y => x.id !== y.id && DDI.pairs[[x.id, y.id].sort().join('|')] === 'Major'));
        if (major) { findings.push(finding(dr, lang, { a: A.name, b: Bi.name }, [A.name, Bi.name])); fired.add(dr.id); }
      }
    }
    // 4. High-risk medicines: a pair no rule has checked is never called safe. It is marked "not verified".
    const hr = RULES.find(x => x.id === 'high_risk_unchecked');
    if (hr) {
      const real = items.filter(i => !i.virtual);
      for (const h of real) {
        if (!h.salts.some(x => SALTS[x.id] && SALTS[x.id].cls.includes('high_risk'))) continue;
        const open = real.filter(o => o !== h && !findings.some(f => f.items.includes(h.name) && f.items.includes(o.name)));
        if (!open.length) continue;
        const hs = h.salts.find(x => SALTS[x.id] && SALTS[x.id].cls.includes('high_risk'));
        findings.push(finding(hr, lang, { a: saltName(hs.id, lang), b: open.map(o => o.name).join(', ') }, [h.name].concat(open.map(o => o.name)), hs.id, { a: saltName(hs.id, 'en') }));
        fired.add(hr.id);
      }
    }
    // Same-salt NSAID pairs are already the duplicate warning; drop the generic NSAID+NSAID copy then.
    const out = findings.filter(f => !(f.rule === 'nsaid_nsaid' && f.items.length === 2 && sameSalt(f.items, items, 'nsaid')));
    const order = { stop: 0, caution: 1, timing: 2 };
    out.sort((a, b) => order[a.severity] - order[b.severity]);
    return out;
  }

  function sameSalt(names, items, cls) {
    const sets = names.map(n => items.find(i => i.name === n)).map(i => i.salts.filter(s => SALTS[s.id] && SALTS[s.id].cls.includes(cls)).map(s => s.id));
    return sets.length === 2 && sets[0].some(x => sets[1].includes(x));
  }

  // Find distinct products matching each tag of the pattern; same-tag pairs need different products.
  function assign(pat, units) {
    const used = [];
    const rec = k => {
      if (k === pat.length) return true;
      for (const u of units) {
        if (!u.tags.has(pat[k])) continue;
        if (used.some(x => x.it === u.it)) continue;
        used.push(u);
        if (rec(k + 1)) return true;
        used.pop();
      }
      return false;
    };
    return rec(0) ? used.slice() : null;
  }

  function finding(rule, lang, vars, itemNames, salt, enVars) {
    return {
      rule: rule.id, severity: rule.severity, items: itemNames, salt: salt || null,
      text: fmt(rule.text[lang] || rule.text.en, vars),
      action: fmt(rule.action[lang] || rule.action.en, vars),
      text_en: fmt(rule.text.en, Object.assign({}, vars, enVars || {})),
      source: rule.source
    };
  }

  /* ---------- daily schedule ---------- */
  const SLOT_ORDER = ['wake', 'before_breakfast', 'morning', 'with_breakfast', 'afternoon', 'evening', 'night', 'as_needed'];
  const SLOT_VIEW = { wake: 'wake', before_breakfast: 'wake', morning: 'morning', with_breakfast: 'morning', with_meal: 'morning', afternoon: 'afternoon', evening: 'evening', night: 'night', as_needed: 'as_needed' };
  const SLOT_LABEL = {
    wake: { en: 'On waking', hi: 'उठते ही', bn: 'ঘুম থেকে উঠে' },
    morning: { en: 'Morning', hi: 'सुबह', bn: 'সকাল' },
    afternoon: { en: 'Afternoon', hi: 'दोपहर', bn: 'দুপুর' },
    evening: { en: 'Evening', hi: 'शाम', bn: 'সন্ধ্যা' },
    night: { en: 'Night', hi: 'रात', bn: 'রাত' },
    as_needed: { en: 'Only when needed', hi: 'ज़रूरत पड़ने पर', bn: 'দরকার হলে' }
  };

  function schedule(parsed, findings, lang) {
    lang = lang || 'en';
    const rows = {};
    const put = (slot, entry) => { (rows[slot] = rows[slot] || []).push(entry); };
    const hasThyroid = parsed.items.some(i => i.classes.includes('thyroid'));
    for (const it of parsed.items) {
      const timing = it.classes.map(c => TIMING[c]).find(Boolean);
      let slots = it.slots.length ? it.slots.slice() : [];
      if (it.prn) slots = ['as_needed'];
      if (!slots.length && timing) slots = [SLOT_VIEW[timing.slot] || 'morning'];
      const spread = { 2: ['morning', 'night'], 3: ['morning', 'afternoon', 'night'], 4: ['morning', 'afternoon', 'evening', 'night'] };
      if (!it.prn && it.perDay >= 2 && new Set(slots.map(s => s === 'wake' ? 'morning' : s)).size < it.perDay) slots = spread[Math.min(4, it.perDay)].slice();
      if (!slots.length) slots = ['morning'];
      let note = timing ? (timing.note[lang] || timing.note.en) : '';
      let moved = false;
      if (it.classes.includes('thyroid')) { slots = ['wake']; }
      // Calcium, iron, antacids and PPIs cannot sit with the thyroid tablet: move them 4 h away.
      if (hasThyroid && (it.classes.includes('cation')) && slots.some(s => s === 'wake' || s === 'morning')) {
        slots = slots.map(s => (s === 'wake' || s === 'morning') ? 'afternoon' : s); moved = true;
        note = TIMING.cation.note[lang] || TIMING.cation.note.en;
      }
      const flag = findings.find(f => f.items.includes(it.name) && f.severity === 'stop');
      Array.from(new Set(slots)).forEach(s => put(s, { name: it.name, note, moved, hold: !!flag }));
    }
    return ['wake', 'morning', 'afternoon', 'evening', 'night', 'as_needed']
      .filter(s => rows[s]).map(s => ({ slot: s, label: SLOT_LABEL[s][lang] || SLOT_LABEL[s].en, items: rows[s] }));
  }

  /* ---------- one call ---------- */
  function analyse(text, lang) {
    const parsed = parse(text);
    const findings = check(parsed, lang);
    const sched = schedule(parsed, findings, lang);
    const level = findings.some(f => f.severity === 'stop') ? 'stop' : findings.some(f => f.severity === 'caution') ? 'caution' : findings.length ? 'timing' : (parsed.items.length ? 'clear' : 'empty');
    return { level, person: parsed.person, items: parsed.items.map(i => ({ ...i, saltsNamed: i.salts.map(s => ({ ...s, name: saltName(s.id, lang) })) })),
      unresolved: parsed.unresolved, alcohol: parsed.alcohol, findings, schedule: sched };
  }

  function detectLang(text) {
    const s = String(text || '');
    const deva = (s.match(/[ऀ-ॿ]/g) || []).length, beng = (s.match(/[ঀ-৿]/g) || []).length;
    if (beng > deva && beng > 2) return 'bn';
    if (deva > 2) return 'hi';
    return /\b(hai|hain|lete|leti|subah|raat|aur|ki|goli|diya|dawai)\b/i.test(s) ? 'hi' : 'en';
  }

  return { analyse, parse, check, schedule, detectLang, skeleton, norm, has, looksOf, LOOK_WORDS, SLOT_LABEL };
});
