/* OnionDose benchmark: a hand-labelled set of dictated medicine lists.
   Measures brand finding, brand -> salt, clash-rule recall and precision, false alarms on safe lists, and speed.
   Usage: node bench/run.js            (prints a table)
          node bench/run.js --md       (writes bench/RESULTS.md) */
'use strict';
const fs = require('fs');
const path = require('path');
const D = require('../public/dose.js');
const { BRANDS, SALTS, RULES } = require('../public/data.js');
const SEV = Object.fromEntries(RULES.map(r => [r.id, r.severity]));
let stopWant = 0, stopMiss = 0;

const cases = JSON.parse(fs.readFileSync(path.join(__dirname, 'cases.json'), 'utf8'));
const saltsOf = name => {
  const b = BRANDS.find(x => x.name === name); if (b) return b.salts.map(s => s[0]).sort().join('+');
  // A generic said by name ("Warfarin 2"): the salt of that name.
  const base = name.replace(/\s[\d.]+$/, '').toLowerCase();
  const id = Object.keys(SALTS).find(k => SALTS[k].name.toLowerCase() === base); return id || null;
};

const cats = {};
const all = { cases: 0, bTP: 0, bFP: 0, bFN: 0, saltOK: 0, saltN: 0, rTP: 0, rFP: 0, rFN: 0, safe: 0, safeAlarm: 0, exact: 0 };
const misses = [];
const bump = (o, k, v) => { o[k] = (o[k] || 0) + v; };

for (const c of cases) {
  const r = D.analyse(c.text, c.lang);
  const got = r.items.map(i => i.name);
  const ruleGot = [...new Set(r.findings.map(f => f.rule))];
  const want = c.brands, wantR = c.rules, allow = c.allow || [];
  const bTP = want.filter(b => got.includes(b)).length;
  const bFP = got.filter(b => !want.includes(b)).length;
  const bFN = want.length - bTP;
  let saltOK = 0;
  r.items.filter(i => want.includes(i.name)).forEach(i => { if (i.salts.map(s => s.id).sort().join('+') === saltsOf(i.name)) saltOK++; });
  wantR.filter(x => SEV[x] === 'stop').forEach(x => { stopWant++; if (!ruleGot.includes(x)) stopMiss++; });
  const rTP = wantR.filter(x => ruleGot.includes(x)).length;
  const rFP = ruleGot.filter(x => !wantR.includes(x) && !allow.includes(x)).length;
  const rFN = wantR.length - rTP;
  const alarm = c.cat === 'safe' && r.findings.some(f => f.severity === 'stop' || f.severity === 'caution');
  const exact = !bFP && !bFN && !rFP && !rFN && !alarm;
  for (const o of [all, (cats[c.cat] = cats[c.cat] || {})]) {
    bump(o, 'cases', 1); bump(o, 'bTP', bTP); bump(o, 'bFP', bFP); bump(o, 'bFN', bFN);
    bump(o, 'saltOK', saltOK); bump(o, 'saltN', want.length);
    bump(o, 'rTP', rTP); bump(o, 'rFP', rFP); bump(o, 'rFN', rFN);
    bump(o, 'safe', c.cat === 'safe' ? 1 : 0); bump(o, 'safeAlarm', alarm ? 1 : 0); bump(o, 'exact', exact ? 1 : 0);
  }
  if (!exact) misses.push({ id: c.id, missedBrands: want.filter(b => !got.includes(b)), extraBrands: got.filter(b => !want.includes(b)),
    missedRules: wantR.filter(x => !ruleGot.includes(x)), extraRules: ruleGot.filter(x => !wantR.includes(x) && !allow.includes(x)) });
}

// Speed: every case run many times on this machine.
const times = [];
for (let k = 0; k < 50; k++) for (const c of cases) { const t = process.hrtime.bigint(); D.analyse(c.text, c.lang); times.push(Number(process.hrtime.bigint() - t) / 1e6); }
times.sort((a, b) => a - b);
const pct = p => times[Math.min(times.length - 1, Math.floor(p * times.length))];

const P = (a, b) => b ? (100 * a / b).toFixed(1) + '%' : 'n/a';
const row = (name, o) => `| ${name} | ${o.cases} | ${P(o.bTP, o.bTP + o.bFN)} | ${P(o.bTP, o.bTP + o.bFP)} | ${P(o.saltOK, o.saltN)} | ${P(o.rTP, o.rTP + o.rFN)} | ${P(o.rTP, o.rTP + o.rFP)} | ${o.exact}/${o.cases} |`;
const order = ['hinglish', 'hindi', 'bengali', 'misspelled', 'noisy', 'high-risk', 'safe'];
const lines = [
  '| Set | Lists | Brand recall | Brand precision | Brand → salt | Clash recall | Clash precision | Fully right |',
  '|---|---|---|---|---|---|---|---|',
  ...order.filter(k => cats[k]).map(k => row(k, cats[k])),
  row('**All**', all)
];
const summary = {
  cases: all.cases, brandRecall: P(all.bTP, all.bTP + all.bFN), brandPrecision: P(all.bTP, all.bTP + all.bFP), saltAccuracy: P(all.saltOK, all.saltN),
  clashRecall: P(all.rTP, all.rTP + all.rFN), clashPrecision: P(all.rTP, all.rTP + all.rFP),
  falseAlarmsOnSafeLists: `${all.safeAlarm}/${all.safe}`, fullyRight: `${all.exact}/${all.cases}`,
  latencyMs: { p50: +pct(0.5).toFixed(3), p95: +pct(0.95).toFixed(3) }, costPerCheckINR: 0, stopMissed: stopMiss + '/' + stopWant, node: process.version
};
const text = [lines.join('\n'), '',
  `Dangerous (stop-level) clashes missed: ${stopMiss} of ${stopWant}`,
  `False alarms on safe lists (any stop or caution warning): ${summary.falseAlarmsOnSafeLists}`,
  `Time per check on this machine: median ${summary.latencyMs.p50} ms, 95th percentile ${summary.latencyMs.p95} ms (Node ${process.version}, ${times.length} runs)`,
  'Cost per check: ₹0 (runs in the browser, no API calls)', '',
  misses.length ? 'Not fully right:\n' + misses.map(m => `- ${m.id}: ` + Object.entries(m).filter(([k, v]) => k !== 'id' && v.length).map(([k, v]) => `${k} ${v.join(', ')}`).join('; ')).join('\n') : 'Every list fully right.'
].join('\n');
console.log(text);
if (process.argv.includes('--md')) {
  fs.writeFileSync(path.join(__dirname, 'RESULTS.md'), '# OnionDose benchmark results\n\nGenerated by `node bench/run.js --md` from `bench/cases.json`.\n\n' + text + '\n');
  fs.writeFileSync(path.join(__dirname, 'results.json'), JSON.stringify({ summary, misses }, null, 2) + '\n');
}
