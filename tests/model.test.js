'use strict';
// Loads the browser scripts into one sandbox and tests the pure model. Run: npm test
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');

const files = ['util.js', 'model.js', 'sample.js'].map(f => fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'));
const ctx = vm.createContext({ console });
vm.runInContext(files.join('\n') +
  '\n;globalThis.api={analyze,buildPlan,scoreRound,levelFor,achievementsFor,catAccuracy,sampleCase,cleanCase,fvAnnuity,MODEL,fmtR,hashStr};', ctx);
const api = ctx.api;

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name); }
  catch (e) { console.error('FAIL  ' + name + '\n      ' + e.message); process.exitCode = 1; }
}
const ids = a => JSON.stringify(a.flagged.map(i => i.id).sort());
const near = (x, y, tol = 1e-6) => assert.ok(Math.abs(x - y) <= tol, `${x} vs ${y}`);

test('sample case flags the expected issues', () => {
  const a = api.analyze(api.sampleCase());
  assert.strictEqual(ids(a), JSON.stringify(['alloc', 'goals', 'gold', 'overlap', 'regular', 'tax', 'ulip']));
});

test('clean direct/index portfolio flags nothing', () => {
  const a = api.analyze(api.cleanCase());
  assert.strictEqual(ids(a), '[]');
  assert.ok(a.overall > 80, 'overall ' + a.overall);
});

test('holdings total and allocation add up', () => {
  const a = api.analyze(api.sampleCase());
  near(a.total, 142e5);
  near(Object.values(a.by).reduce((s, x) => s + x, 0), a.total);
  near(a.eqPct, 98 / 142 * 100, 1e-9);
});

test('scores are inside 0-100 and overall is the weighted blend', () => {
  [api.sampleCase(), api.cleanCase()].forEach(p => {
    const a = api.analyze(p);
    Object.values(a.scores).forEach(s => assert.ok(s >= 0 && s <= 100));
    const w = a.scores.S * .2 + a.scores.C * .25 + a.scores.O * .15 + a.scores.R * .25 + a.scores.E * .15;
    near(a.overall, w, 1e-9);
  });
});

test('empty portfolio is handled', () => {
  const a = api.analyze({ client: {}, holdings: [], goals: [] });
  assert.strictEqual(a.empty, true);
  assert.strictEqual(a.issues.length, 0);
  assert.strictEqual(api.buildPlan(a).length, 0);
});

test('regular-plan impact scales with the assumed cost gap', () => {
  const p = api.sampleCase(); p.client.gap = 0.4;
  const lo = api.analyze(p).issues.find(i => i.id === 'regular').annual;
  p.client.gap = 0.8;
  const hi = api.analyze(p).issues.find(i => i.id === 'regular').annual;
  near(hi, lo * 2, 1e-6);
});

test('annuity maths: zero rate is simple multiplication, positive rate compounds', () => {
  near(api.fvAnnuity(100, 0, 20), 2000);
  near(api.fvAnnuity(100, 10, 2), 100 * 2.1, 1e-9);
});

test('near-term goal shortfall counts safe assets correctly', () => {
  const a = api.analyze(api.sampleCase());
  near(a.near.need, 25e5);
  near(a.near.safe, 8e5 + 18e5 * 0.5);     // cash + half of medium/long debt
  near(a.near.shortfall, 8e5);
  const p = api.sampleCase(); p.holdings.push({ id: 'x', name: 'Liquid', cat: 'short', plan: 'direct', amt: 20, ter: 0.2 });
  assert.ok(!api.analyze(p).flagged.some(i => i.id === 'goals'));
});

test('idle cash is not flagged when it is earmarked for near-term goals', () => {
  const a = api.analyze(api.sampleCase());
  assert.ok(!a.flagged.some(i => i.id === 'cash'));
  const p = api.sampleCase(); p.goals = []; p.holdings.find(h => h.cat === 'cash').amt = 20;
  assert.ok(api.analyze(p).flagged.some(i => i.id === 'cash'));
});

test('overlap cost is measured net of the direct-plan saving', () => {
  const p = api.sampleCase();
  const withGap = api.analyze(p).issues.find(i => i.id === 'overlap').annual;
  p.client.gap = 0;
  const noGap = api.analyze(p).issues.find(i => i.id === 'overlap').annual;
  assert.ok(withGap > 0 && withGap < noGap, 'a bigger trail gap must shrink the overlap cost, not add to it');
});

test('plan totals equal the sum of flagged issues and are sorted by urgency', () => {
  const a = api.analyze(api.sampleCase()), plan = api.buildPlan(a);
  assert.strictEqual(plan.length, a.flagged.length);
  near(a.annualTotal, a.flagged.reduce((s, i) => s + i.annual, 0));
  const rank = { high: 0, med: 1, low: 2 };
  for (let i = 1; i < plan.length; i++) assert.ok(rank[plan[i - 1].severity] <= rank[plan[i].severity]);
});

test('perfect round earns 10 x 30 + 20 + 50 XP; false alarms lose the bonus', () => {
  const a = api.analyze(api.sampleCase());
  const perfect = {}; a.issues.forEach(i => perfect[i.id] = i.flagged ? 'issue' : 'fine');
  const r = api.scoreRound(a, perfect);
  assert.strictEqual(r.correct, 10); assert.strictEqual(r.xp, 370); assert.ok(r.perfect);
  near(r.spotted, r.stakeTotal);
  const wrong = { ...perfect, cash: 'issue' };
  const r2 = api.scoreRound(a, wrong);
  assert.strictEqual(r2.falseAlarms, 1); assert.strictEqual(r2.xp, 9 * 30);
  const allFine = {}; a.issues.forEach(i => allFine[i.id] = 'fine');
  const r3 = api.scoreRound(a, allFine);
  assert.strictEqual(r3.missed, 7); assert.strictEqual(r3.spotted, 0);
});

test('levels step up at the right XP', () => {
  assert.strictEqual(api.levelFor(0).title, 'Review Trainee');
  assert.strictEqual(api.levelFor(150).title, 'Junior Analyst');
  assert.strictEqual(api.levelFor(3000).title, 'Second Opinion Expert');
  assert.strictEqual(api.levelFor(3000).next, null);
});

test('achievements and category accuracy come from history', () => {
  const a = api.analyze(api.sampleCase());
  const ans = {}; a.issues.forEach(i => ans[i.id] = i.flagged ? 'issue' : 'fine');
  const h = Object.assign(api.scoreRound(a, ans), { falseAlarms: 0 });
  const ach = Object.fromEntries(api.achievementsFor([h]).map(x => [x.id, x.ok]));
  assert.ok(ach.first && ach.sharp && ach.perfect && ach.clean && ach.cost && ach.risk);
  assert.ok(!ach.veteran && !ach.master);
  const acc = api.catAccuracy([h]);
  assert.strictEqual(acc.C.n, 3); assert.strictEqual(acc.C.ok, 3);
});

test('hash is stable and sensitive to changes', () => {
  assert.strictEqual(api.hashStr('abc'), api.hashStr('abc'));
  assert.notStrictEqual(api.hashStr('abc'), api.hashStr('abd'));
});

console.log(`\n${passed} checks passed`);
