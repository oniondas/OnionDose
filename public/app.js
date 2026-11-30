/* OnionDose UI: dictated text in (Wispr Flow types into the box), findings and a safer day out. */
(function () {
  'use strict';
  const T = window.DOSE_I18N, D = window.OnionDose, DATA = window.DoseData;
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const VOICE = { hi: 'hi-IN', bn: 'bn-IN', en: 'en-IN' };

  let lang = (() => { try { const l = localStorage.getItem('dose-lang'); if (T[l]) return l; } catch {} return 'hi'; })();
  let last = null;
  const t = (k, ...a) => { const v = (T[lang] && T[lang][k] !== undefined) ? T[lang][k] : T.en[k]; return typeof v === 'function' ? v(...a) : v; };

  function applyLang() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
    document.querySelectorAll('[data-tp]').forEach(el => { el.placeholder = t(el.dataset.tp); });
    document.querySelectorAll('.langs button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.lang === lang)));
    $('#stats').textContent = t('stats', DATA.BRANDS.length, DATA.RULES.length);
    if (last) run(false);
    if (typeof view !== 'undefined' && view === 'today') renderToday();
    if (typeof view !== 'undefined' && view === 'help') renderHelp();
  }
  document.querySelectorAll('.langs button').forEach(b => b.addEventListener('click', () => {
    lang = b.dataset.lang; try { localStorage.setItem('dose-lang', lang); } catch {}
    applyLang();
  }));

  /* ---------- run ---------- */
  function run(scroll) {
    const text = $('#say').value.trim();
    if (!text) return;
    last = D.analyse(text, lang);
    render(last);
    if (scroll !== false) $('#result').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }
  $('#form').addEventListener('submit', e => { e.preventDefault(); stopSpeaking(); run(); });
  $('#say').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); } });
  $('#clear').addEventListener('click', () => { $('#say').value = ''; last = null; $('#result').hidden = true; document.body.dataset.level = 'none'; stopSpeaking(); $('#say').focus(); });
  document.querySelectorAll('[data-ex]').forEach(b => b.addEventListener('click', () => { $('#say').value = window.DOSE_EXAMPLES[+b.dataset.ex]; run(); }));

  /* ---------- render ---------- */
  const ICON = {
    stop: '<svg viewBox="0 0 24 24"><path d="M8 2.5h8L21.5 8v8L16 21.5H8L2.5 16V8z" fill="currentColor"/><path d="M8 12h8" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></svg>',
    caution: '<svg viewBox="0 0 24 24"><path d="M12 3 22 20.5H2z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M12 9.5v5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="17.4" r="1.2" fill="#fff"/></svg>',
    timing: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="currentColor"/><path d="M12 7v5l3.2 2" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>',
    clear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="currentColor"/><path d="m7.5 12.2 3 3 6-6.4" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    empty: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 12h8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>'
  };

  function verdictText(r) {
    const n = r.findings.filter(f => f.severity === r.level).length;
    if (r.level === 'stop') return t('v_stop', n);
    if (r.level === 'caution') return t('v_caution', n);
    if (r.level === 'timing') return t('v_timing');
    if (r.level === 'clear') return t('v_clear');
    return t('v_empty');
  }

  function render(r) {
    document.body.dataset.level = r.level;
    $('#result').hidden = false;
    $('#vIco').innerHTML = ICON[r.level] || ICON.empty;
    $('#vHead').textContent = verdictText(r);
    const names = r.items.map(i => i.name).join(' · ');
    $('#vFor').textContent = (r.person ? t('for_person', r.person) + ' · ' : '') + names;

    // What we heard: said -> brand -> salts
    const heard = r.items.map(i => {
      const how = i.how === 'exact' ? '' : '<small class="how">' + esc(t('how_' + i.how)) + '</small>';
      const salts = i.saltsNamed.map(s => '<span class="salt">' + esc(s.name) + (s.mg ? ' <i>' + esc(fmtMg(s.mg)) + '</i>' : '') + '</span>').join('');
      const flag = r.findings.find(f => f.items.includes(i.name));
      return '<li data-sev="' + (flag ? flag.severity : 'ok') + '"><span class="said">“' + esc(i.said) + '”' + how + '</span>' +
        '<b class="brand">' + esc(i.name) + '</b><span class="salts">' + salts + '</span></li>';
    });
    if (r.alcohol) heard.push('<li data-sev="note"><span class="said">' + esc(t('alcohol')) + '</span><b class="brand">' + esc(DATA.SALTS.alcohol[lang] || 'Alcohol') + '</b><span class="salts"></span></li>');
    r.unresolved.forEach(u => heard.push('<li data-sev="vague"><span class="said">“' + esc(u.said) + '”</span><b class="brand">' + esc(t('vague', u.kind)) + '?</b><span class="salts"><span class="hint">' + esc(t('vague_hint')) + '</span></span></li>'));
    $('#heard').innerHTML = heard.join('') || '<li class="none">' + esc(t('v_empty')) + '</li>';

    // Findings
    $('#findHead').hidden = !r.findings.length;
    $('#finds').innerHTML = r.findings.map((f, i) =>
      '<li data-sev="' + f.severity + '">' +
      '<span class="sev-ico" aria-hidden="true">' + ICON[f.severity] + '</span>' +
      '<div><p class="tag">' + esc(t('sev_' + f.severity)) + ' · ' + f.items.map(esc).join(' + ') + '</p>' +
      '<p class="ftext">' + esc(f.text) + '</p>' +
      '<p class="fact">' + esc(f.action) + '</p>' +
      (f.assumed ? '<p class="assumed">' + esc(t('assumed')) + '</p>' : '') +
      '<p class="src">' + esc(t('source')) + ': <a href="' + esc(f.source.url) + '" target="_blank" rel="noopener">' + esc(f.source.title) + '</a> · ' + esc(t('why_n')) + ' <code>' + esc(f.rule) + '</code></p></div></li>').join('');

    // Schedule
    $('#slots').innerHTML = r.schedule.map(s => '<li><h4>' + esc(s.label) + '</h4><ul>' +
      s.items.map(it => '<li class="' + (it.hold ? 'hold' : '') + '"><b>' + esc(it.name) + '</b>' +
        (it.hold ? '<small class="holdtxt">' + esc(t('hold')) + '</small>' : it.moved ? '<small>' + esc(t('moved')) + '</small>' : it.note ? '<small>' + esc(it.note) + '</small>' : '') + '</li>').join('') +
      '</ul></li>').join('');

    $('#share').href = 'https://wa.me/?text=' + encodeURIComponent(shareText(r));
  }

  function fmtMg(mg) { return mg < 1 ? Math.round(mg * 1000) + ' mcg' : (Number.isInteger(mg) ? mg : mg.toFixed(1)) + ' mg'; }

  function shareText(r) {
    const lines = [t('share_head', r.person), verdictText(r), ''];
    r.findings.forEach(f => { lines.push('• ' + f.text); lines.push('  → ' + f.action); });
    if (r.schedule.length) { lines.push(''); r.schedule.forEach(s => lines.push(s.label + ': ' + s.items.map(i => i.name + (i.hold ? ' (' + t('hold') + ')' : '')).join(', '))); }
    lines.push('', t('footer'));
    return lines.join('\n');
  }

  /* ---------- read aloud (speech out only; input comes from Wispr Flow) ---------- */
  let speaking = false;
  function voiceFor(l) {
    const vs = speechSynthesis.getVoices();
    return vs.find(v => v.lang === VOICE[l]) || vs.find(v => v.lang && v.lang.startsWith(l)) || null;
  }
  function speak() {
    if (!last || !('speechSynthesis' in window)) return;
    if (speaking) return stopSpeaking();
    const parts = [verdictText(last)].concat(last.findings.map(f => f.text + ' ' + f.action));
    speechSynthesis.cancel();
    speaking = true; $('#read').textContent = t('stopread');
    parts.forEach((p, i) => {
      const u = new SpeechSynthesisUtterance(p.replace(/\bmg\b/g, lang === 'en' ? 'milligrams' : 'mg'));
      u.lang = VOICE[lang]; const v = voiceFor(lang); if (v) u.voice = v; u.rate = 0.95;
      if (i === parts.length - 1) u.onend = u.onerror = stopSpeaking;
      speechSynthesis.speak(u);
    });
  }
  function stopSpeaking() { if ('speechSynthesis' in window) speechSynthesis.cancel(); speaking = false; $('#read').textContent = t('read'); }
  $('#read').addEventListener('click', speak);
  $('#print').addEventListener('click', () => window.print());



  /* ---------- voice in and out, beyond Wispr Flow ---------- */
  // Speak a short line aloud in the current language (used for answers and the check questions).
  function sayAloud(text) {
    if (!('speechSynthesis' in window) || !text) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(String(text).replace(/\bmg\b/g, lang === 'en' ? 'milligrams' : 'mg'));
      u.lang = VOICE[lang]; const v = voiceFor(lang); if (v) u.voice = v; u.rate = 0.92;
      speechSynthesis.speak(u);
    } catch (e) {}
  }
  // Wispr Flow is the main way in. When it is not installed, the phone browser's own voice typing fills the same box.
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null, recBtn = null;
  document.querySelectorAll('.mic').forEach(btn => {
    if (!SR) return;
    btn.hidden = false;
    btn.addEventListener('click', () => {
      if (rec) { rec.stop(); return; }
      const box = document.getElementById(btn.dataset.for);
      rec = new SR(); recBtn = btn;
      rec.lang = VOICE[lang]; rec.interimResults = true; rec.continuous = false;
      const start = box.value ? box.value.replace(/\s*$/, ' ') : '';
      btn.classList.add('on'); btn.querySelector('span').textContent = t('listening');
      rec.onresult = e => { box.value = start + Array.from(e.results).map(r => r[0].transcript).join(' '); box.dispatchEvent(new Event('input')); };
      rec.onend = rec.onerror = () => {
        btn.classList.remove('on'); btn.querySelector('span').textContent = t('mic'); rec = null;
        if (btn.dataset.for === 'vfSay' && box.value.trim()) $('#vfAnswer').click();
        if (btn.dataset.for === 'askSay' && box.value.trim()) $('#askForm').requestSubmit();
      };
      try { rec.start(); } catch (e) { rec = null; btn.classList.remove('on'); }
    });
  });

  /* ---------- views ---------- */
  const TD = window.OnionToday;
  const store = {
    get: (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
  };
  let plan = store.get('dose-plan', null), log = store.get('dose-log', []);
  let view = 'check';
  function show(v) {
    view = ['check', 'today', 'help'].includes(v) ? v : 'check';
    $('#vCheck').hidden = view !== 'check'; $('#vToday').hidden = view !== 'today'; $('#vHelp').hidden = view !== 'help';
    document.querySelectorAll('.tabs a').forEach(a => a.setAttribute('aria-current', String(a.dataset.view === view)));
    if (view === 'today') renderToday();
    if (view === 'help') renderHelp();
  }
  window.addEventListener('hashchange', () => show(location.hash.slice(1)));

  $('#saveToday').addEventListener('click', () => {
    if (!last) return;
    plan = TD.planFrom(last); plan.text = $('#say').value.trim(); store.set('dose-plan', plan);
    $('#saveToday').textContent = t('saved');
    setTimeout(() => { location.hash = 'today'; }, 600);
  });

  /* ---------- today ---------- */
  const slotName = s => (D.SLOT_LABEL[s] && (D.SLOT_LABEL[s][lang] || D.SLOT_LABEL[s].en)) || s;
  function looksText(l) {
    const T2 = T[lang] || T.en;
    return [l.size && T2.size[l.size], l.colour && T2.colour[l.colour], l.shape && T2.shape[l.shape]].filter(Boolean).join(' ') +
      (l.food ? (l.size || l.colour || l.shape ? ' · ' : '') + T2.food[l.food] : '');
  }
  function refreshPlan() {
    // Re-read the saved list in the current language so slot notes and holds stay in step with the checker.
    if (plan && plan.text) { const r = D.analyse(plan.text, lang); const p = TD.planFrom(r); p.text = plan.text; plan = p; }
  }
  function renderToday() {
    refreshPlan();
    const now = new Date(), nowSlot = TD.slotAt(now);
    $('#tHead').textContent = t('today_h', plan && plan.person);
    $('#tNow').textContent = t('now_is', slotName(nowSlot));
    $('#tEmpty').hidden = !!(plan && plan.doses.length);
    const order = ['wake', 'morning', 'afternoon', 'evening', 'night', 'as_needed'];
    const doses = plan ? plan.doses.slice().sort((a, b) => (a.slot === nowSlot ? -1 : 0) - (b.slot === nowSlot ? -1 : 0) || order.indexOf(a.slot) - order.indexOf(b.slot)) : [];
    $('#doses').innerHTML = doses.map((d, i) => {
      const done = TD.takenToday(log, d.name, d.slot, now);
      const lk = looksText(d.looks);
      return '<li class="dose' + (d.slot === nowSlot ? ' now' : '') + (done ? ' done' : '') + (d.hold ? ' hold' : '') + '">' +
        '<p class="when">' + esc(slotName(d.slot)) + '</p><b class="dname">' + esc(d.name) + '</b>' +
        (lk ? '<p class="looks">' + esc(lk) + '</p>' : '') +
        (d.hold ? '<p class="holdtxt">' + esc(t('held')) + '</p>' : done ? '<p class="donetxt">✓ ' + esc(t('taken_at', done.at)) + '</p>' :
          '<button type="button" class="btn big take" data-i="' + i + '">' + esc(t('taken_btn')) + '</button>') + '</li>';
    }).join('');
    $('#doses').querySelectorAll('.take').forEach(b => b.addEventListener('click', () => openVerify(doses[+b.dataset.i])));
    renderLog();
  }
  function renderLog() {
    const k = TD.dayKey(new Date());
    const mine = log.filter(e => e.day === k);
    $('#logList').innerHTML = mine.length ? mine.map(e => '<li><b>' + esc(e.at) + '</b> ' + esc(e.name) + ' <small>' + esc(slotName(e.slot)) + '</small></li>').join('') : '<li class="none">' + esc(t('log_none')) + '</li>';
    $('#logShare').href = 'https://wa.me/?text=' + encodeURIComponent(t('log_msg', plan && plan.person, mine.map(e => e.at + '  ' + e.name)));
  }

  /* ---------- the 4-point check ---------- */
  let vDose = null, vAns = {}, vLate = false;
  function openVerify(d) {
    vDose = d; vAns = {}; vLate = false; vMsg = ''; vSpoken = ''; $('#vfSay').value = ''; $('#vfHeard').hidden = true;
    drawVerify();
    const dlg = $('#verify'); if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }
  function drawVerify() {
    const now = new Date(), checks = TD.verify(vDose, plan, log, now);
    const nowTxt = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    $('#vfHead').textContent = t('v_h', vDose.name);
    const yn = id => '<span class="yn"><button type="button" class="btn ' + (vAns[id] === true ? '' : 'ghost') + '" data-a="' + id + '" data-v="1">' + esc(t('yes')) + '</button>' +
      '<button type="button" class="btn ' + (vAns[id] === false ? '' : 'ghost') + '" data-a="' + id + '" data-v="0">' + esc(t('no')) + '</button></span>';
    $('#vfList').innerHTML = checks.filter(c => !c.hidden).map((c, i) => {
      let txt = '', st = c.ok === null ? (vAns[c.id] === true ? 'ok' : vAns[c.id] === false ? 'bad' : 'ask') : c.ok ? 'ok' : 'bad', extra = '';
      if (c.id === 'person') { txt = t('c_person', c.person); extra = yn('person'); }
      if (c.id === 'time') { txt = c.ok ? t('c_time_ok', slotName(c.slot)) : t('c_time_bad', slotName(c.slot), nowTxt); if (!c.ok) { extra = '<label class="late"><input type="checkbox" id="late"' + (vLate ? ' checked' : '') + '> ' + esc(t('late_ok')) + '</label>'; if (vLate) st = 'ok'; } }
      if (c.id === 'strip') { txt = t('c_strip', c.name.toUpperCase()); extra = yn('strip'); }
      if (c.id === 'twice') txt = c.ok ? t('c_twice_ok') : t('c_twice_bad', c.at);
      if (c.id === 'hold') txt = t('c_hold');
      return '<li class="' + st + '"><span class="num">' + (i + 1) + '</span><div><p>' + esc(txt) + '</p>' + extra + '</div></li>';
    }).join('');
    $('#vfList').querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', () => { vAns[b.dataset.a] = b.dataset.v === '1'; drawVerify(); }));
    const late = $('#late'); if (late) late.addEventListener('change', () => { vLate = late.checked; drawVerify(); });
    const res = TD.canLog(checks, vAns, vLate);
    $('#vfOk').disabled = !res.ok;
    const refused = vAns.person === false || vAns.strip === false;
    const stop = refused ? t('no_answer') : res.why === 'twice' ? t('c_twice_bad', checks.find(c => c.id === 'twice').at) : res.why === 'hold' ? t('c_hold') : '';
    const finalStop = vMsg || stop;
    $('#vfStop').hidden = !finalStop; $('#vfStop').textContent = finalStop;
    // Say the next open question aloud, once.
    const nextQ = res.ok ? '' : vAns.person === undefined ? t('c_person', plan.person) : vAns.strip === undefined ? t('c_strip', vDose.name) : '';
    if (nextQ && nextQ !== vSpoken && !finalStop) { vSpoken = nextQ; sayAloud(nextQ); }
  }
  let vMsg = '', vSpoken = '';
  $('#vfAnswer').addEventListener('click', () => {
    const txt = $('#vfSay').value.trim(); if (!txt) return;
    const a = TD.spokenAnswer(txt, vDose, vAns);
    $('#vfHeard').hidden = false; $('#vfHeard').textContent = t('vf_heard', txt);
    vMsg = '';
    if (a.needName) { vMsg = t('vf_need_name', vDose.name.toUpperCase()); sayAloud(vMsg); }
    if (a.person !== undefined) vAns.person = a.person;
    if (a.strip !== undefined) { if (vAns.person === undefined) vAns.person = true; vAns.strip = a.strip; if (!a.strip) { vMsg = t('vf_mismatch', a.read, vDose.name); sayAloud(vMsg); } }
    $('#vfSay').value = '';
    drawVerify();
    if (vMsg && a.strip === undefined) { $('#vfStop').hidden = false; $('#vfStop').textContent = vMsg; }
  });
  $('#vfSay').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#vfAnswer').click(); } });
  $('#vfOk').addEventListener('click', () => {
    const res = TD.canLog(TD.verify(vDose, plan, log, new Date()), vAns, vLate);
    if (!res.ok) return;
    log = TD.logDose(log, vDose, new Date()); store.set('dose-log', log);
    sayAloud(vDose.name + '. ' + t('taken_at', log[log.length - 1].at));
    $('#verify').close ? $('#verify').close() : $('#verify').removeAttribute('open');
    renderToday();
  });

  /* ---------- which tablet? ---------- */
  $('#askForm').addEventListener('submit', e => {
    e.preventDefault();
    const q = $('#askSay').value.trim(); if (!q) return;
    if (TD.danger(q).length) { location.hash = 'help'; show('help'); $('#dangerMsg').hidden = false; return; }
    if (!plan) { $('#answer').hidden = false; $('#answer').textContent = t('empty_today'); return; }
    refreshPlan();
    const w = TD.whichPill(q, plan, log, new Date());
    let html = '';
    const list = ds => '<ol class="cands">' + ds.map(d => '<li><b>' + esc(d.name.toUpperCase()) + '</b>' + (looksText(d.looks) ? ' <small>' + esc(looksText(d.looks)) + '</small>' : '') + '</li>').join('') + '</ol>';
    if (w.kind === 'one') html = '<p>' + esc(t('a_one', w.matches[0].name)) + '</p>';
    else if (w.kind === 'maybe') html = '<p>' + esc(t('a_maybe', w.matches[0].name)) + '</p>';
    else if (w.kind === 'many') html = '<p>' + esc(t('a_many', w.matches.length)) + '</p>' + list(w.matches);
    else if (w.kind === 'all_taken') html = '<p class="stopmsg">' + esc(t('a_all_taken')) + '</p>';
    else if (w.kind === 'named') html = w.taken ? '<p class="stopmsg">' + esc(t('a_named_taken', w.dose.name, w.taken.at)) + '</p>' : w.dose.hold ? '<p class="stopmsg">' + esc(w.dose.name + ': ' + t('held')) + '</p>' : '<p>' + esc(t('a_named', w.dose.name, slotName(w.dose.slot))) + '</p>';
    else if (w.kind === 'not_in_plan') html = '<p class="stopmsg">' + esc(t('a_not_in_plan', w.name)) + '</p>';
    else html = '<p class="stopmsg">' + esc(t('a_none')) + '</p>';
    const one = w.kind === 'one' || w.kind === 'maybe' ? w.matches[0] : w.kind === 'named' && !w.taken && !w.dose.hold ? w.dose : null;
    if (one) html += '<button type="button" class="btn big" id="ansTake">' + esc(t('taken_btn')) + ': ' + esc(one.name) + '</button>';
    $('#answer').innerHTML = html; $('#answer').hidden = false;
    sayAloud($('#answer').querySelector('p') ? Array.from($('#answer').querySelectorAll('p,li b')).map(e => e.textContent).join('. ') : '');
    if (one) $('#ansTake').addEventListener('click', () => openVerify(one));
  });
  // Danger words while dictating the list: show a help link at once, but never jump away mid-sentence.
  $('#say').addEventListener('input', () => { $('#dangerCheck').hidden = !TD.danger($('#say').value).length; });

  $('#cal').addEventListener('click', () => {
    if (!plan) return;
    const blob = new Blob([TD.ics(plan, 'OnionDose' + (plan.person ? ' · ' + plan.person : ''))], { type: 'text/calendar' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'oniondose-reminders.ics'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });

  /* ---------- help ---------- */
  let contacts = store.get('dose-contacts', { gName: '', gPhone: '', dPhone: '' });
  const telOf = p => 'tel:' + String(p || '').replace(/[^\d+]/g, '');
  const waOf = p => String(p || '').replace(/\D/g, '').replace(/^0+/, '').replace(/^(\d{10})$/, '91$1');
  function renderHelp() {
    $('#gName').value = contacts.gName; $('#gPhone').value = contacts.gPhone; $('#dPhone').value = contacts.dPhone;
    $('#callG').textContent = t('call_guardian', contacts.gName);
    $('#callG').href = contacts.gPhone ? telOf(contacts.gPhone) : '#help';
    $('#callD').href = contacts.dPhone ? telOf(contacts.dPhone) : '#help';
    $('#callG').classList.toggle('off', !contacts.gPhone); $('#callD').classList.toggle('off', !contacts.dPhone);
  }
  $('#contacts').addEventListener('submit', e => {
    e.preventDefault();
    contacts = { gName: $('#gName').value.trim(), gPhone: $('#gPhone').value.trim(), dPhone: $('#dPhone').value.trim() };
    store.set('dose-contacts', contacts); $('#cSaved').hidden = false; renderHelp();
  });
  $('#sendLoc').addEventListener('click', () => {
    const who = plan && plan.person;
    const go = url => { location.href = 'https://wa.me/' + waOf(contacts.gPhone) + '?text=' + encodeURIComponent(t('loc_msg', who, url)); };
    if (!navigator.geolocation) { $('#locNote').hidden = false; $('#locNote').textContent = t('loc_fail'); return go(''); }
    navigator.geolocation.getCurrentPosition(
      p => go('https://maps.google.com/?q=' + p.coords.latitude.toFixed(5) + ',' + p.coords.longitude.toFixed(5)),
      () => { $('#locNote').hidden = false; $('#locNote').textContent = t('loc_fail'); go(''); },
      { enableHighAccuracy: true, timeout: 8000 });
  });

  applyLang();
  show(location.hash.slice(1));
  window.OnionDoseApp = { run, show, setLang: l => { lang = l; applyLang(); }, savePlan: () => $('#saveToday').click(), today: () => ({ plan, log }), setLog: l => { log = l; store.set('dose-log', log); } };
})();
