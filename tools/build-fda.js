/* Build-time cross-check against US FDA drug labels (openFDA, api.fda.gov, public domain).
   For each OnionDose salt, fetch one single-ingredient label and read its Contraindications and Drug Interactions
   sections. Record which other OnionDose salts the label names, with a short snippet, in bench/fda_labels.json,
   and write bench/FDA_AUDIT.md: every label-named pair and whether OnionDose already warns about it.
   It is an audit, not a runtime source: a label naming a drug is not always a warning, so nothing here
   reaches the app until a person writes a plain-language rule for it.
   Run: node tools/build-fda.js [--cache dir] */
'use strict';
const fs = require('fs'), path = require('path');
const { SALTS } = require('../public/data.js');
const D = require('../public/dose.js');
const DDI = require('../public/ddinter.js');

// Our salt id -> US label generic name(s). null = no US label (India-only or not a single drug).
const US = {
  paracetamol: ['acetaminophen'], aspirin: ['aspirin'], fexofenadine: ['fexofenadine hydrochloride'], torsemide: ['torsemide'], isosorbide: ['isosorbide mononitrate', 'isosorbide dinitrate'],
  nitroglycerin: ['nitroglycerin'], vitd3: null, iron: null, calcium: null, folic: null, antacid: null, alcohol: null, caffeine: null,
  cotrimoxazole: ['sulfamethoxazole and trimethoprim'], lithium: ['lithium carbonate'], insulin: ['insulin glargine'],
  mefenamic: ['mefenamic acid'], levothyroxine: ['levothyroxine sodium'], clavulanate: null, pantoprazole: ['pantoprazole sodium'],
  rabeprazole: ['rabeprazole sodium'], esomeprazole: ['esomeprazole magnesium'], metformin: ['metformin hydrochloride'],
  sitagliptin: ['sitagliptin'], montelukast: ['montelukast sodium'], levocetirizine: ['levocetirizine dihydrochloride'],
  cetirizine: ['cetirizine hydrochloride'], fexofenadine: ['fexofenadine hydrochloride'], dicyclomine: ['dicyclomine hydrochloride'],
  ondansetron: ['ondansetron'], amiodarone: ['amiodarone hydrochloride'], tramadol: ['tramadol hydrochloride'],
  escitalopram: ['escitalopram'], sertraline: ['sertraline hydrochloride'], fluoxetine: ['fluoxetine'], ciprofloxacin: ['ciprofloxacin'],
  ofloxacin: ['ofloxacin'], losartan: ['losartan potassium'], olmesartan: ['olmesartan medoxomil'], enalapril: ['enalapril maleate'],
  amlodipine: ['amlodipine besylate'], diclofenac: ['diclofenac sodium'], naproxen: ['naproxen'], clopidogrel: ['clopidogrel'],
  warfarin: ['warfarin sodium'], prednisolone: ['prednisolone'], dexamethasone: ['dexamethasone'], erythromycin: ['erythromycin'],
  methotrexate: ['methotrexate'], digoxin: ['digoxin'], atorvastatin: ['atorvastatin calcium'], rosuvastatin: ['rosuvastatin calcium']
};
// Words a label uses for each of our salts.
const WORDS = {
  paracetamol: ['acetaminophen'], aspirin: ['aspirin'], isosorbide: ['isosorbide'], nitroglycerin: ['nitroglycerin'],
  cotrimoxazole: ['sulfamethoxazole', 'trimethoprim'], insulin: ['insulin'], alcohol: ['alcohol', 'ethanol'], antacid: ['antacid', 'aluminum hydroxide', 'magnesium hydroxide'],
  calcium: ['calcium carbonate', 'calcium supplement'], iron: ['iron', 'ferrous'], vitd3: ['vitamin d'], folic: ['folic acid'], clavulanate: ['clavulan'],
  mefenamic: ['mefenamic'], lithium: ['lithium'], torsemide: ['torsemide']
};
// Pairs a label names that were read by hand and are not interactions.
const READ = {
  'aspirin|diclofenac': 'NSAID label: allergy to aspirin is a contraindication, not a clash', 'aspirin|mefenamic': 'same: aspirin allergy history',
  'aspirin|naproxen': 'same: aspirin allergy history', 'clarithromycin|esomeprazole': 'H. pylori regimen: the PPI label points to the antibiotic labels',
  'clarithromycin|omeprazole': 'H. pylori regimen; clarithromycin label: no dose adjustment', 'clarithromycin|rabeprazole': 'H. pylori regimen',
  'amoxicillin|esomeprazole': 'H. pylori regimen', 'amoxicillin|omeprazole': 'H. pylori regimen', 'amoxicillin|rabeprazole': 'H. pylori regimen'
};
const RANK = { Major: 3, Moderate: 2, Minor: 1, Unknown: 0 };

async function label(id, cache) {
  const f = cache && path.join(cache, id + '.json');
  if (f && fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, 'utf8'));
  let best = null;
  for (const g of US[id] === undefined ? [SALTS[id].name.toLowerCase()] : US[id]) {
    const url = 'https://api.fda.gov/drug/label.json?search=openfda.generic_name:%22' + encodeURIComponent(g) + '%22&limit=20';
    const res = await fetch(url);
    if (res.status === 404) continue;
    if (!res.ok) throw new Error('openFDA ' + id + ': HTTP ' + res.status);
    const js = await res.json();
    // A single-ingredient label with an interactions section, longest first.
    const ok = js.results.filter(r => (r.openfda.generic_name || []).some(n => n.toLowerCase() === g) && (r.drug_interactions || r.contraindications || r.ask_doctor_or_pharmacist || r.do_not_use));
    const len = r => (r.drug_interactions || []).concat(r.ask_doctor_or_pharmacist || []).join('').length;
    ok.sort((a, b) => len(b) - len(a));
    if (ok[0]) { best = { generic: g, set_id: ok[0].set_id, version: ok[0].version, effective: ok[0].effective_time,
      contraindications: (ok[0].contraindications || []).join(' '), interactions: (ok[0].drug_interactions || []).join(' '),
      otc: (ok[0].do_not_use || []).concat(ok[0].ask_doctor_or_pharmacist || []).join(' ') }; break; }
  }
  if (f) { fs.mkdirSync(cache, { recursive: true }); fs.writeFileSync(f, JSON.stringify(best)); }
  return best;
}

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function snippet(text, i, w) { const s = Math.max(0, text.lastIndexOf('.', i - 1) + 1), e = text.indexOf('.', i + w); return text.slice(s, e < 0 ? undefined : Math.min(e + 1, s + 260)).trim().replace(/\s+/g, ' '); }
const item = id => ({ key: id, name: SALTS[id].name, salts: [{ id, mg: null }], classes: SALTS[id].cls.concat([id]), perDay: 1 });

(async () => {
  const ci = process.argv.indexOf('--cache'), cache = ci > 0 ? process.argv[ci + 1] : null;
  const ids = Object.keys(SALTS), labels = {}, noLabel = [];
  for (const id of ids) {
    if (US[id] === null) { noLabel.push(id); continue; }
    const l = await label(id, cache); if (!l) { noLabel.push(id); continue; }
    labels[id] = l; await new Promise(r => setTimeout(r, cache ? 0 : 300));
  }
  const pairs = {};
  for (const [id, l] of Object.entries(labels)) {
    for (const [sect, text] of [['Contraindications', l.contraindications], ['Drug interactions', l.interactions], ['OTC: do not use / ask a pharmacist', l.otc || '']]) {
      for (const o of ids) {
        if (o === id) continue;
        for (const w of WORDS[o] || [SALTS[o].name.toLowerCase()]) {
          const m = new RegExp('\\b' + esc(w) + '\\b', 'i').exec(text); if (!m) continue;
          const k = [id, o].sort().join('|'), p = pairs[k] = pairs[k] || { labels: [] };
          if (!p.labels.some(x => x.of === id && x.section === sect)) p.labels.push({ of: id, section: sect, set_id: l.set_id, text: snippet(text, m.index, w.length) });
          break;
        }
      }
    }
  }
  // Coverage: our own rules (DDInter off), then DDInter.
  const saved = DDI.pairs; DDI.pairs = {};
  const rows = Object.entries(pairs).map(([k, p]) => {
    const [a, b] = k.split('|');
    const own = D.check({ items: [item(a), item(b)], unresolved: [], alcohol: false }, 'en').filter(x => x.rule !== 'high_risk_unchecked').map(x => x.rule);
    const contra = p.labels.some(x => x.section === 'Contraindications');
    return { k, a, b, own: [...new Set(own)], ddi: saved[k] || '', contra, p };
  });
  DDI.pairs = saved;
  const out = { source: 'US FDA drug labels via openFDA (api.fda.gov), public domain', built: new Date().toISOString().slice(0, 10),
    labels: Object.fromEntries(Object.entries(labels).map(([id, l]) => [id, { generic: l.generic, set_id: l.set_id, effective: l.effective }])), noLabel, pairs };
  fs.writeFileSync(path.join(__dirname, '..', 'bench', 'fda_labels.json'), JSON.stringify(out, null, 1) + '\n');

  const gap = rows.filter(r => !r.own.length && RANK[r.ddi] !== 3 && !READ[r.k]);
  gap.sort((x, y) => (y.contra - x.contra) || (RANK[y.ddi] || 0) - (RANK[x.ddi] || 0) || x.k.localeCompare(y.k));
  const covered = rows.length - gap.length;
  const nm = id => SALTS[id].name;
  const md = ['# FDA label cross-check', '',
    `Generated by \`node tools/build-fda.js\` from US FDA labels (openFDA, public domain). ${Object.keys(labels).length} of ${ids.length} OnionDose salts have a single-ingredient US label; ${noLabel.length} do not (${noLabel.map(nm).join(', ')}).`, '',
    `The labels' Contraindications and Drug Interactions sections (and, on over-the-counter labels, "Do not use" and "Ask a doctor or pharmacist") name **${rows.length}** pairs among OnionDose's salts. OnionDose already warns on **${covered - Object.keys(READ).length}** of them (own rule, or DDInter Major), and ${Object.keys(READ).length} were read by hand and are not clashes. The **${gap.length}** below are named on a label but get no warning yet. A label naming a drug is not always a warning (some say "no effect"), so each one needs reading before it becomes a rule.`, '',
    '| Pair | Label section | DDInter | Label says |', '|---|---|---|---|',
    ...gap.map(r => `| ${nm(r.a)} + ${nm(r.b)} | ${[...new Set(r.p.labels.map(x => x.section))].join(', ')} | ${r.ddi || '—'} | ${r.p.labels[0].text.replace(/\|/g, '/').slice(0, 220)} (${nm(r.p.labels[0].of)} label) |`),
    '', '## Already covered', '', '| Pair | OnionDose |', '|---|---|',
    ...rows.filter(r => READ[r.k]).map(r => `| ${nm(r.a)} + ${nm(r.b)} | read by hand, not a clash: ${READ[r.k]} |`),
    ...rows.filter(r => !gap.includes(r) && !READ[r.k]).sort((x, y) => x.k.localeCompare(y.k)).map(r => `| ${nm(r.a)} + ${nm(r.b)} | ${r.own.length ? r.own.join(', ') : 'DDInter Major (ask first)'} |`)].join('\n') + '\n';
  fs.writeFileSync(path.join(__dirname, '..', 'bench', 'FDA_AUDIT.md'), md);
  console.log('labels', Object.keys(labels).length, 'no label', noLabel.length, 'label-named pairs', rows.length, 'covered', covered, 'gap', gap.length,
    'contraindicated gaps', gap.filter(r => r.contra).length);
  const contraGap = gap.filter(r => r.contra); if (contraGap.length) console.log('contraindicated, not warned:', contraGap.map(r => nm(r.a) + '+' + nm(r.b)).join('; '));
})().catch(e => { console.error(e.message); process.exit(1); });
