const test = require('node:test');
const assert = require('node:assert');
const D = require('../public/dose.js');
const T = require('../public/today.js');

const LIST = 'Papa subah khali pet Thyronorm 50, Telma 40 safed lambi goli raat ko khane ke baad, Ecosprin 75 chhoti gol safed goli raat ko khane ke baad, Atorva 10 safed gol raat ko';
const NIGHT = new Date(2026, 10, 30, 21, 5);
const plan = T.planFrom(D.analyse(LIST, 'hi'));

test('looks and food words are read from dictation', () => {
  const telma = plan.doses.find(d => d.name === 'Telma 40');
  assert.deepStrictEqual(telma.looks, { colour: 'white', shape: 'long', food: 'after' });
  assert.strictEqual(telma.slot, 'night');
});

test('which pill: three white night tablets means no guess, read the strip', () => {
  const w = T.whichPill('वो रात वाली सफ़ेद गोली कौन सी है?', plan, [], NIGHT);
  assert.strictEqual(w.kind, 'many');
  assert.deepStrictEqual(w.matches.map(d => d.name).sort(), ['Atorva 10', 'Ecosprin 75', 'Telma 40']);
});

test('which pill: white and long narrows to one', () => {
  const w = T.whichPill('raat wali lambi safed goli', plan, [], NIGHT);
  assert.strictEqual(w.kind, 'one');
  assert.strictEqual(w.matches[0].name, 'Telma 40');
});

test('which pill: a look nobody recorded is never used to rule a tablet out', () => {
  const p = T.planFrom(D.analyse('Papa raat ko Telma 40, raat ko Ecosprin 75 safed', 'en'));
  const w = T.whichPill('raat wali safed goli', p, [], NIGHT);
  assert.strictEqual(w.kind, 'many');
});

test('4-point check: both questions must be yes, and a second dose is refused', () => {
  const telma = plan.doses.find(d => d.name === 'Telma 40');
  let log = [];
  assert.deepStrictEqual(T.canLog(T.verify(telma, plan, log, NIGHT), { person: true }), { ok: false, why: 'strip' });
  assert.deepStrictEqual(T.canLog(T.verify(telma, plan, log, NIGHT), { person: true, strip: true }), { ok: true });
  log = T.logDose(log, telma, NIGHT);
  assert.deepStrictEqual(T.canLog(T.verify(telma, plan, log, NIGHT), { person: true, strip: true }), { ok: false, why: 'twice' });
  const w = T.whichPill('Telma le lun?', plan, log, NIGHT);
  assert.strictEqual(w.kind, 'named');
  assert.ok(w.taken);
});

test('4-point check: the morning tablet at night needs an extra yes; a held tablet never logs', () => {
  const thy = plan.doses.find(d => d.name === 'Thyronorm 50');
  assert.deepStrictEqual(T.canLog(T.verify(thy, plan, [], NIGHT), { person: true, strip: true }), { ok: false, why: 'time' });
  assert.deepStrictEqual(T.canLog(T.verify(thy, plan, [], NIGHT), { person: true, strip: true }, true), { ok: true });
  const held = T.planFrom(D.analyse('Dadi Telma H aur Dytor subah, Zerodol P teen baar', 'hi')).doses.find(d => d.hold);
  assert.ok(held, 'triple whammy puts a tablet on hold');
  assert.strictEqual(T.canLog(T.verify(held, plan, [], NIGHT), { person: true, strip: true }, true).why, 'hold');
});

test('danger words in Hinglish, Hindi and Bengali bring up help', () => {
  assert.deepStrictEqual(T.danger('mujhe chakkar aa raha hai'), ['dizzy']);
  assert.ok(T.danger('गलती से दो बार ले ली').includes('overdose'));
  assert.ok(T.danger('বুকে ব্যথা করছে').includes('chest'));
  assert.deepStrictEqual(T.danger('raat wali safed goli kaun si hai'), []);
});

test('calendar reminders: one daily event per dose time', () => {
  const ics = T.ics(plan, 'Papa');
  assert.strictEqual((ics.match(/BEGIN:VEVENT/g) || []).length, 2);
  assert.ok(ics.includes('RRULE:FREQ=DAILY'));
});

test('4-point check by voice: "haan" answers the person, the strip needs its name read aloud', () => {
  const telma = { name: 'Telma 40', slot: 'night' };
  assert.deepStrictEqual(T.spokenAnswer('हाँ जी', telma, {}), { person: true });
  assert.deepStrictEqual(T.spokenAnswer('haan', telma, { person: true }), { needName: true });
  assert.deepStrictEqual(T.spokenAnswer('टेल्मा 40', telma, { person: true }), { strip: true, read: 'Telma 40' });
  assert.deepStrictEqual(T.spokenAnswer('Ecosprin 75', telma, { person: true }), { strip: false, read: 'Ecosprin 75' });
  assert.deepStrictEqual(T.spokenAnswer('নিশ্চয়ই', telma, {}), {});
});

test('hands-free commands: short phrases in three languages; a medicine list is never a command', () => {
  assert.strictEqual(T.command('Check karo'), 'check');
  assert.strictEqual(T.command('आज की दवा'), 'today');
  assert.strictEqual(T.command('আবার বলো'), 'repeat');
  assert.strictEqual(T.command('okay, use for today'), 'save');
  assert.strictEqual(T.command('Hindi'), 'lang_hi');
  assert.strictEqual(T.command('agli goli'), 'next');
  assert.strictEqual(T.command('Papa subah Telma 40 aur raat ko Ecosprin 75 lete hain'), null);
  assert.strictEqual(T.command('aaj Dolo 650'), null);
  assert.strictEqual(T.command('haan'), null);
});
