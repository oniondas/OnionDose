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

  applyLang();
  window.OnionDoseApp = { run, setLang: l => { lang = l; applyLang(); } };
})();
