/* OnionDose Today: the elder's side. Which tablet now, a 4-point check before a dose is marked taken,
   a taken log, and danger words that bring up the help panel. Pure functions; app.js draws them. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./dose.js'));
  else root.OnionToday = factory(root.OnionDose);
})(typeof self !== 'undefined' ? self : this, function (D) {
  'use strict';
  const { norm, has, looksOf } = D;

  /* Dose times. The family can change them; these are the defaults used for reminders. */
  const SLOT_TIME = { wake: '06:30', morning: '08:30', afternoon: '13:30', evening: '18:00', night: '21:00' };
  const SLOTS = ['wake', 'morning', 'afternoon', 'evening', 'night'];

  // Which dose slot a clock time belongs to.
  function slotAt(date) {
    const h = date.getHours() + date.getMinutes() / 60;
    if (h >= 5 && h < 7.5) return 'wake';
    if (h >= 7.5 && h < 11.5) return 'morning';
    if (h >= 11.5 && h < 16.5) return 'afternoon';
    if (h >= 16.5 && h < 19.5) return 'evening';
    return 'night';
  }

  const SLOT_ASK = [
    ['wake', ['khali pet', 'khaali pet', 'uthte hi', 'empty stomach', 'खाली पेट', 'उठते ही', 'খালি পেটে']],
    ['morning', ['subah', 'subha', 'morning', 'सुबह', 'সকালে', 'সকাল', 'nashte']],
    ['afternoon', ['dopahar', 'dophar', 'afternoon', 'lunch', 'दोपहर', 'দুপুরে', 'দুপুর']],
    ['evening', ['shaam', 'sham', 'evening', 'शाम', 'সন্ধ্যায়', 'বিকেলে']],
    ['night', ['raat', 'rat', 'night', 'raat wali', 'रात', 'রাতে', 'রাত', 'sone se pehle', 'सोने से पहले']]
  ];

  /* Danger words: any of these in what the elder says brings up the help panel at once. */
  const DANGER = [
    ['dizzy', ['chakkar', 'chakkar aa', 'dizzy', 'चक्कर', 'মাথা ঘুরছে', 'মাথা ঘোরা']],
    ['faint', ['behosh', 'faint', 'fainted', 'बेहोश', 'অজ্ঞান']],
    ['breath', ['saans', 'saas', 'sans nahi', 'breathless', 'can not breathe', 'cant breathe', 'साँस', 'सांस', 'শ্বাস', 'নিঃশ্বাস']],
    ['chest', ['seene me dard', 'seene mein dard', 'chest pain', 'सीने में दर्द', 'छाती में दर्द', 'বুকে ব্যথা']],
    ['fall', ['gir gaya', 'gir gayi', 'gir gai', 'fell', 'fall', 'गिर गया', 'गिर गई', 'গিয়েছি পড়ে', 'পড়ে গেছি', 'পড়ে গেছে']],
    ['bleed', ['khoon', 'bleeding', 'blood aa', 'खून', 'রক্ত']],
    ['overdose', ['do baar le li', 'do baar kha li', 'galti se', 'double le li', 'zyada le li', 'jyada le li', 'took twice', 'took two', 'too many', 'ज़्यादा ले ली', 'ज्यादा ले ली', 'गलती से', 'दो बार ले ली', 'ভুল করে', 'দুবার খেয়ে']],
    ['help', ['help', 'bachao', 'madad', 'emergency', 'बचाओ', 'मदद', 'বাঁচাও', 'সাহায্য']]
  ];
  function danger(text) {
    const n = norm(text);
    return DANGER.filter(([, w]) => has(n, w)).map(([k]) => k);
  }

  /* The plan: the schedule from a check, with how each tablet looks. */
  function planFrom(result) {
    const look = {};
    result.items.forEach(i => { look[i.name] = i.looks || {}; });
    const doses = [];
    result.schedule.forEach(s => s.items.forEach(it => doses.push({ name: it.name, slot: s.slot, hold: it.hold, note: it.note, looks: look[it.name] || {} })));
    return { person: result.person, doses };
  }

  const dayKey = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  function takenToday(log, name, slot, now) {
    const k = dayKey(now);
    return log.find(e => e.day === k && e.name === name && e.slot === slot) || null;
  }

  /* "Raat wali safed goli kaun si hai?" Narrow the doses down; never pick one on looks alone. */
  function whichPill(question, plan, log, now) {
    const n = norm(question);
    const askedSlot = (SLOT_ASK.find(([, w]) => has(n, w)) || [])[0] || null;
    const slot = askedSlot || slotAt(now);
    const want = looksOf(n);
    const inSlot = plan.doses.filter(d => d.slot === slot);
    // A brand said by name is checked directly.
    const named = D.parse(question).items.map(i => i.name);
    if (named.length) {
      // "Telma" said without a strength still means the Telma in this plan (Telma 40), not another Telma.
      const base = s => s.split(' ')[0].toLowerCase();
      const same = x => named.includes(x.name) || named.some(nm => base(nm) === base(x.name));
      const d = plan.doses.find(x => same(x) && x.slot === slot) || plan.doses.find(same);
      return { kind: d ? 'named' : 'not_in_plan', slot, name: named[0], dose: d || null, taken: d ? takenToday(log, d.name, d.slot, now) : null, want };
    }
    const fits = d => Object.keys(want).every(k => !d.looks[k] || d.looks[k] === want[k]);
    const unknown = d => Object.keys(want).some(k => !d.looks[k]);
    const cands = inSlot.filter(fits);
    const taken = cands.filter(d => takenToday(log, d.name, d.slot, now));
    const open = cands.filter(d => !takenToday(log, d.name, d.slot, now));
    let kind = 'none';
    if (open.length === 1) kind = unknown(open[0]) ? 'maybe' : 'one';
    else if (open.length > 1) kind = 'many';
    else if (taken.length) kind = 'all_taken';
    return { kind, slot, want, matches: open, taken, inSlot };
  }

  /* The 4-point check before a dose is marked taken. Two are asked, two are checked from the clock and the log. */
  function verify(dose, plan, log, now) {
    const already = takenToday(log, dose.name, dose.slot, now);
    const nowSlot = slotAt(now);
    return [
      { id: 'person', ask: true, ok: null, person: plan.person },
      { id: 'time', ask: false, ok: dose.slot === nowSlot || (dose.slot === 'wake' && nowSlot === 'morning'), slot: dose.slot, nowSlot },
      { id: 'strip', ask: true, ok: null, name: dose.name },
      { id: 'twice', ask: false, ok: !already, at: already ? already.at : null },
      { id: 'hold', ask: false, ok: !dose.hold, hidden: !dose.hold }
    ];
  }
  // A dose can be logged only when every check passed; a missed time needs one more yes, a second dose or a held tablet never.
  function canLog(checks, answers, lateOk) {
    for (const c of checks) {
      if (c.id === 'twice' && !c.ok) return { ok: false, why: 'twice' };
      if (c.id === 'hold' && !c.ok) return { ok: false, why: 'hold' };
      if (c.ask && answers[c.id] !== true) return { ok: false, why: c.id };
      if (c.id === 'time' && !c.ok && !lateOk) return { ok: false, why: 'time' };
    }
    return { ok: true };
  }
  function logDose(log, dose, now) {
    return log.concat([{ day: dayKey(now), name: dose.name, slot: dose.slot, at: String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0') }]);
  }

  /* Calendar file: one daily reminder per dose time, so the phone rings even when the app is closed. */
  function ics(plan, title) {
    const by = {};
    plan.doses.filter(d => d.slot in SLOT_TIME).forEach(d => { (by[d.slot] = by[d.slot] || []).push(d.name + (d.hold ? ' (ask doctor first)' : '')); });
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const today = dayKey(new Date()).replace(/-/g, '');
    const esc = s => String(s).replace(/[\\,;]/g, m => '\\' + m);
    const ev = Object.keys(by).map(slot => [
      'BEGIN:VEVENT', 'UID:oniondose-' + slot + '-' + today + '@oniondose', 'DTSTAMP:' + stamp,
      'DTSTART:' + today + 'T' + SLOT_TIME[slot].replace(':', '') + '00', 'DURATION:PT10M', 'RRULE:FREQ=DAILY',
      'SUMMARY:' + esc(title + ': ' + by[slot].join(', ')),
      'DESCRIPTION:' + esc('Open OnionDose and tap Taken. Read the name on the strip before you take it.'),
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(title), 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'].join('\r\n'));
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//OnionDose//EN'].concat(ev, ['END:VCALENDAR']).join('\r\n');
  }


  /* Spoken answers inside the 4-point check: "haan" / "nahi", or the elder reads the strip name aloud. */
  const YES = ['haan', 'han', 'haa', 'ha ji', 'haan ji', 'ji', 'ji haan', 'yes', 'yeah', 'sahi', 'theek', 'thik', 'हाँ', 'हां', 'जी', 'जी हाँ', 'सही', 'ঠিক', 'হ্যাঁ', 'হ্যা', 'হুম'];
  const NO = ['nahi', 'nahin', 'na', 'no', 'galat', 'नहीं', 'नही', 'ना', 'गलत', 'না', 'ভুল'];
  function spokenAnswer(text, dose, answers) {
    const n = norm(text);
    const named = D.parse(text).items.map(i => i.name);
    const base = s => s.split(' ')[0].toLowerCase();
    const out = {};
    if (named.length) {
      // Reading the strip aloud is the strongest check: the name must be this dose's brand.
      const ok = named.some(nm => nm === dose.name || base(nm) === base(dose.name));
      out.strip = ok; out.read = named[0];
      return out;
    }
    const yes = has(n, YES), no = has(n, NO);
    if (yes === no) return out;  // nothing clear: ask again
    const next = answers.person === undefined ? 'person' : 'strip';
    if (next === 'strip' && yes) return { needName: true };  // a bare "haan" is not enough for the strip: read the name
    out[next] = yes;
    return out;
  }

  /* Hands-free voice commands. Only a short utterance can be a command, so a dictated medicine list is never mistaken for one. */
  const COMMANDS = [
    ['lang_en', ['english', 'english mein', 'angrezi', 'इंग्लिश', 'अंग्रेज़ी', 'অংরেজি', 'ইংরেজি', 'ইংলিশ']],
    ['lang_hi', ['hindi', 'hindi mein', 'हिंदी', 'हिन्दी', 'হিন্দি']],
    ['lang_bn', ['bangla', 'bengali', 'bangla mein', 'बांग्ला', 'बंगाली', 'বাংলা']],
    ['check', ['check', 'check karo', 'check it', 'jaanch', 'jaanch karo', 'जाँच', 'जांच', 'जाँच करो', 'চেক', 'চেক করো', 'পরীক্ষা']],
    ['save', ['use for today', 'use this list', 'save', 'save it', 'save karo', 'roz ke liye', 'सेव', 'सेव करो', 'रोज़ के लिए', 'সেভ', 'সেভ করো']],
    ['today', ['today', 'aaj', 'aaj ki dawai', 'aaj ki dawaiyan', 'my doses', 'आज', 'आज की दवा', 'आज की दवाएँ', 'আজ', 'আজকের ওষুধ']],
    ['help_view', ['help screen', 'open help', 'emergency screen', 'मदद स्क्रीन']],
    ['next', ['next', 'next dose', 'agla', 'agli', 'agli goli', 'abhi ki goli', 'take now', 'अगला', 'अगली', 'अगली गोली', 'পরের', 'পরেরটা']],
    ['repeat', ['repeat', 'again', 'say again', 'phir se', 'phir se bolo', 'dobara', 'dobara bolo', 'फिर से', 'दोबारा', 'আবার', 'আবার বলো']],
    ['read', ['read', 'read it', 'read aloud', 'padh ke sunao', 'sunao', 'पढ़ो', 'पढ़ कर सुनाओ', 'सुनाओ', 'পড়ো', 'পড়ে শোনাও', 'শোনাও']],
    ['share', ['share', 'whatsapp', 'send to family', 'bhejo', 'भेजो', 'शेयर', 'পাঠাও', 'শেয়ার']],
    ['clear', ['clear', 'start over', 'new list', 'saaf karo', 'naya', 'साफ़ करो', 'नई लिस्ट', 'মুছে দাও', 'নতুন']],
    ['cancel', ['cancel', 'stop', 'ruko', 'band karo', 'not now', 'abhi nahi', 'रुको', 'बंद करो', 'अभी नहीं', 'থামো', 'বন্ধ করো', 'এখন না']],
    ['call_family', ['call family', 'call home', 'ghar pe phone karo', 'beta ko phone', 'beti ko phone', 'घर फोन करो', 'বাড়িতে ফোন করো']],
    ['call_doctor', ['call doctor', 'doctor ko phone', 'doctor ko phone karo', 'डॉक्टर को फोन', 'ডাক্তারকে ফোন']],
    ['call_112', ['call 112', '112', 'emergency call', 'police', 'इमरजेंसी']],
    ['call_108', ['call 108', '108', 'ambulance', 'एम्बुलेंस', 'অ্যাম্বুলেন্স']],
    ['location', ['send location', 'location bhejo', 'meri location', 'लोकेशन भेजो', 'লোকেশন পাঠাও']]
  ];
  function command(text) {
    const n = norm(text).replace(/[.!?।,]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!n || n.split(' ').length > 5) return null;
    const exact = COMMANDS.find(([, w]) => w.includes(n));
    if (exact) return exact[0];
    // A short phrase that contains a command word ("okay check karo", "please read it").
    const hit = COMMANDS.find(([, w]) => has(n, w));
    if (!hit) return null;
    if (D.parse(text).items.length) return null;  // a brand name was said: it is a list or an answer, not a command
    return hit[0];
  }

  return { command, spokenAnswer, SLOT_TIME, SLOTS, slotAt, danger, planFrom, whichPill, verify, canLog, logDose, takenToday, ics, dayKey };
});
