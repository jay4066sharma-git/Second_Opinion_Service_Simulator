'use strict';
/* Portfolio review engine. Pure functions: no DOM, no storage.
   Holdings and goals amounts are entered in ₹ lakh and converted to rupees here. */

/* Assumptions. All are editable constants; the README explains each one. */
const MODEL = {
  ltcgExempt: 125000,   // annual long-term capital gains exemption on listed equity (₹) - verify current rules
  ltcgRate: 12.5,       // LTCG rate on listed equity above the exemption (%) - verify current rules
  cashYield: 4,         // assumed yield on idle savings balances (%)
  goldDrag: 0.8,        // assumed yearly cost of holding physical gold: storage, purity, spread (%)
  ulipBench: 0.5,       // assumed cost of a comparable direct mutual fund (%)
  ulipFlag: 1.5,        // ULIP average charge above this is flagged (%)
  overlapBench: 0.2,    // cost of a plain index fund used as the overlap benchmark (%)
  advisoryFlag: 1.25,   // advisory fee above this is flagged (% of assets a year)
  advisoryBench: 1.0,   // fee level used to measure the saving (%)
  crashHit: 0.35,       // equity drawdown used for allocation risk
  goalCrash: 0.30,      // drawdown applied to near-term goal money held in risky assets
  nearTermYears: 3,
  concLimit: 25,        // single holding limit (% of portfolio)
  goldFlag: 5,          // physical gold share that gets flagged (%)
  cashKeep: 3,          // cash share treated as a normal emergency buffer (%)
  regularFlag: 5,       // regular-plan share of portfolio that gets flagged (%)
  impactYears: 20,
};

const CATS = {
  core:     { label: 'Large / flexi / index equity', limit: 3 },
  midsmall: { label: 'Mid / small / thematic equity', limit: 2 },
  intl:     { label: 'International equity', limit: 1 },
  debt:     { label: 'Debt, medium to long term', safe: 0.5 },
  short:    { label: 'Liquid & short-term debt', safe: 1 },
  ulip:     { label: 'ULIP / insurance-linked', note: 'treated as equity-linked' },
  gold:     { label: 'Physical gold' },
  goldfund: { label: 'Gold ETF / fund' },
  cash:     { label: 'Cash & savings', safe: 1 },
};
const EQUITY_CATS = ['core', 'midsmall', 'intl', 'ulip'];
const SCORE_CATS = { S: 'Suitability', C: 'Costs', O: 'Optimisation', R: 'Risk', E: 'Efficiency' };
const WEIGHTS = { S: 0.20, C: 0.25, O: 0.15, R: 0.25, E: 0.15 };

const META = {
  regular:  { cat: 'C', title: 'Regular vs direct plans',   q: 'Is avoidable distributor commission leaking out of fund returns?' },
  overlap:  { cat: 'O', title: 'Fund overlap',               q: 'Are several funds doing the same job at active-fund prices?' },
  alloc:    { cat: 'S', title: 'Equity allocation vs age',   q: 'Does the equity share fit the investor’s age and risk appetite?' },
  goals:    { cat: 'R', title: 'Near-term goal cover',       q: 'Is money needed within three years sitting in safe assets?' },
  ulip:     { cat: 'C', title: 'ULIP charges',               q: 'Are insurance-linked products costing far more than they should?' },
  tax:      { cat: 'E', title: 'Tax-loss harvesting',        q: 'Is the investor using the yearly equity gains exemption?' },
  cash:     { cat: 'E', title: 'Idle cash',                  q: 'Is cash beyond a normal buffer sitting idle?' },
  gold:     { cat: 'E', title: 'Physical gold',              q: 'Is a large share held as physical gold?' },
  conc:     { cat: 'O', title: 'Single-holding concentration', q: 'Does one holding dominate the portfolio?' },
  advisory: { cat: 'C', title: 'Advisory fee',               q: 'Is the advice fee high for what it is?' },
};
const ISSUE_ORDER = ['regular', 'overlap', 'alloc', 'goals', 'ulip', 'tax', 'cash', 'gold', 'conc', 'advisory'];

/** Future value of a yearly saving, compounded at rate r% for n years. */
function fvAnnuity(a, r, n) {
  if (!a) return 0;
  const i = r / 100;
  return i > 0 ? a * (Math.pow(1 + i, n) - 1) / i : a * n;
}

function gradeFor(score) {
  return score >= 80 ? 'Excellent' : score >= 65 ? 'Good' : score >= 50 ? 'Fair' : 'Needs Attention';
}

function emptyAnalysis() {
  return { empty: true, total: 0, issues: [], flagged: [], scores: { S: 0, C: 0, O: 0, R: 0, E: 0 },
           overall: 0, grade: '-', annualTotal: 0, impactTotal: 0, riskTotal: 0, nFunds: 0, drivers: {} };
}

function analyze(p) {
  const c = p.client || {};
  const age = num(c.age) || 40;
  const risk = [0, 1, 2].includes(+c.risk) ? +c.risk : 1;
  const ret = num(c.ret), trailGap = num(c.gap), adv = num(c.advFee);
  const tlh = c.tlh || 'none';

  const H = (p.holdings || []).map(h => ({
    id: h.id, name: h.name || 'Untitled', cat: CATS[h.cat] ? h.cat : 'core',
    plan: h.plan || 'na', amt: Math.max(0, num(h.amt)) * 1e5, ter: Math.max(0, num(h.ter)),
  })).filter(h => h.amt > 0);
  const G = (p.goals || []).map(g => ({
    name: g.name || 'Goal', amt: Math.max(0, num(g.amt)) * 1e5, years: Math.max(0, num(g.years)),
  })).filter(g => g.amt > 0);

  const total = sum(H, h => h.amt);
  if (!total) return emptyAnalysis();

  const by = {}; Object.keys(CATS).forEach(k => by[k] = 0);
  H.forEach(h => by[h.cat] += h.amt);
  const eq = sum(EQUITY_CATS, k => by[k]);
  const eqPct = eq / total * 100;
  const ideal = clamp(110 - age + (risk - 1) * 10, 20, 85);
  const gap = eqPct - ideal;

  const mfAmt = sum(H.filter(h => h.plan !== 'na'), h => h.amt);
  const regAmt = sum(H.filter(h => h.plan === 'regular'), h => h.amt);
  const wTer = sum(H, h => h.amt * h.ter) / total;
  const totalCost = wTer + adv;

  // overlap: more funds than a simple portfolio needs in each equity group
  const groups = [];
  let excess = 0, overlapCost = 0;
  ['core', 'midsmall', 'intl'].forEach(k => {
    const hs = H.filter(h => h.cat === k), n = hs.length, lim = CATS[k].limit;
    const ex = Math.max(0, n - lim), amt = sum(hs, h => h.amt);
    groups.push({ k, n, lim, ex, amt });
    if (ex > 0) {
      const gTer = sum(hs, h => h.amt * h.ter) / amt;
      const regShare = sum(hs.filter(h => h.plan === 'regular'), h => h.amt) / amt;
      // measured after the direct-plan saving so the two checks do not double count
      const netTer = Math.max(0, gTer - regShare * trailGap);
      overlapCost += amt * ex / n * Math.max(0, netTer - MODEL.overlapBench) / 100;
      excess += ex;
    }
  });
  const nFunds = H.filter(h => ['core', 'midsmall', 'intl', 'debt', 'short', 'goldfund'].includes(h.cat)).length;

  const top = H.reduce((a, b) => (b.amt > a.amt ? b : a), H[0]);
  const maxConc = top.amt / total * 100;

  // near-term goals vs safe assets
  const near = G.filter(g => g.years <= MODEL.nearTermYears);
  const need = sum(near, g => g.amt);
  const safe = sum(H, h => h.amt * (CATS[h.cat].safe || 0));
  const shortfall = Math.max(0, need - safe);

  const cashPctRaw = by.cash / total * 100;
  const excessCash = Math.max(0, by.cash - Math.max(total * MODEL.cashKeep / 100, need));
  const goldPct = by.gold / total * 100;
  const ulipAvg = by.ulip ? sum(H.filter(h => h.cat === 'ulip'), h => h.amt * h.ter) / by.ulip : 0;

  /* ---------- scores (0-100) ---------- */
  const shortfallPct = shortfall / total * 100;
  const S = clamp(100 - 1.5 * Math.abs(gap), 0, 100);
  const C = clamp(100 - (totalCost - 0.8) * 40, 0, 100);
  const O = clamp(100 - 4 * excess - 2 * Math.max(0, maxConc - MODEL.concLimit), 0, 100);
  const R = clamp(100 - 4 * shortfallPct - Math.max(0, gap), 0, 100);
  const tlhPen = tlh === 'none' ? 25 : tlh === 'sometimes' ? 10 : 0;
  const E = clamp(100 - tlhPen - 4 * (excessCash / total * 100) - 1.5 * goldPct, 0, 100);
  const scores = { S, C, O, R, E };
  const overall = sum(Object.keys(WEIGHTS), k => scores[k] * WEIGHTS[k]);

  /* ---------- issues ---------- */
  function issue(id, flagged, o) {
    const annual = flagged ? (o.annual || 0) : 0;
    const impact = fvAnnuity(annual, ret, MODEL.impactYears);
    const riskAmt = flagged ? (o.risk || 0) : 0;
    const stake = annual > 0 ? impact : riskAmt;
    const severity = !flagged ? 'none' : stake >= 1e6 ? 'high' : stake >= 3e5 ? 'med' : 'low';
    return { id, cat: META[id].cat, title: META[id].title, q: META[id].q, flagged, facts: o.facts,
             evidence: o.evidence, annual, impact, risk: riskAmt, stake, severity,
             steps: o.steps || [], caution: o.caution || '' };
  }
  const yrs = MODEL.impactYears;
  const issues = [];

  // 1 regular plans
  const regSave = regAmt * trailGap / 100;
  const regFlag = regAmt / total * 100 >= MODEL.regularFlag && regSave > 0;
  issues.push(issue('regular', regFlag, {
    annual: regSave,
    facts: [['Fund assets in regular plans', `${fmtR(regAmt)} (${fmtP(mfAmt ? regAmt / mfAmt * 100 : 0, 0)} of fund assets)`],
            ['Assumed regular vs direct cost gap', fmtP(trailGap, 2)]],
    evidence: regFlag
      ? `${fmtR(regAmt)} sits in regular plans. At an assumed ${fmtP(trailGap, 2)} cost gap that is about ${fmtR(regSave)} a year, or ${fmtR(fvAnnuity(regSave, ret, yrs))} over ${yrs} years at ${fmtP(ret)} growth.`
      : 'Little of the portfolio is in regular plans, so commission leakage is small.',
    steps: ['Find the direct-plan version of each regular fund (same scheme, lower expense ratio).',
            'Switch in stages, checking exit loads and the capital gains tax on units sold.',
            'If you want advice, pay a registered investment adviser a clear fee instead of paying through commission.'],
    caution: 'A switch is a sale and a fresh purchase, so check the tax on gains before moving large amounts.',
  }));

  // 2 overlap
  const ovFlag = excess >= 2;
  const gtxt = groups.filter(g => g.n).map(g => `${g.n} ${CATS[g.k].label.toLowerCase()} (${g.lim} is plenty)`).join(', ');
  issues.push(issue('overlap', ovFlag, {
    annual: overlapCost,
    facts: [['Funds held per group', groups.filter(g => g.n).map(g => `${g.n} ${g.k === 'core' ? 'large/flexi' : g.k === 'midsmall' ? 'mid/small' : 'international'}`).join(' · ') || 'none'],
            ['Equity funds in total', String(sum(groups, g => g.n))]],
    evidence: ovFlag
      ? `${gtxt}. About ${excess} funds add little new exposure. Paying active-fund fees on the duplicated part costs roughly ${fmtR(overlapCost)} a year compared with a ${fmtP(MODEL.overlapBench)} index fund.`
      : 'The number of funds in each group is in a sensible range.',
    steps: ['Pick one or two funds per group and list what each one holds.',
            'Merge the duplicates, preferably into a low-cost index fund for the large-cap core.',
            'Do it in steps to spread out the tax on gains.'],
    caution: 'Overlap is estimated from fund counts, not from looking at the actual stocks each fund holds. Check the factsheets.',
  }));

  // 3 allocation
  const over = gap >= 10, under = gap <= -20;
  issues.push(issue('alloc', over || under, {
    annual: 0, risk: over ? gap / 100 * total * MODEL.crashHit : 0,
    facts: [['Age · risk appetite', `${age} · ${['conservative', 'moderate', 'aggressive'][risk]}`],
            ['Equity share (ULIPs included)', fmtP(eqPct, 0)],
            ['Rule-of-thumb reference (110 − age, adjusted)', fmtP(ideal, 0)]],
    evidence: over
      ? `Equity is ${fmtP(eqPct, 0)} against a reference of about ${fmtP(ideal, 0)}. In a ${fmtP(MODEL.crashHit * 100, 0)} equity fall, the extra equity alone could lose around ${fmtR(gap / 100 * total * MODEL.crashHit)}.`
      : under ? `Equity is only ${fmtP(eqPct, 0)} against a reference of about ${fmtP(ideal, 0)}, so long-term growth may fall short of the goals.`
      : `Equity of ${fmtP(eqPct, 0)} is close to the reference of ${fmtP(ideal, 0)}.`,
    steps: over ? ['Set a target allocation in writing and move toward it in tranches over several months.',
                   'Route new money and goal-linked money into debt first, which avoids selling equity.']
                : ['Raise equity gradually through monthly SIPs rather than one lump sum.'],
    caution: 'The reference is a common rule of thumb, not a personal recommendation. Your own goals and comfort with losses matter more.',
  }));

  // 4 near-term goals
  issues.push(issue('goals', shortfall > 0, {
    annual: 0, risk: shortfall * MODEL.goalCrash,
    facts: [[`Goals due within ${MODEL.nearTermYears} years`, need ? `${near.map(g => g.name).join(', ')} · ${fmtR(need)}` : 'none'],
            ['Safe assets (cash, liquid & short debt at 100%, other debt at 50%)', fmtR(safe)]],
    evidence: shortfall > 0
      ? `Near-term goals need ${fmtR(need)} but safe assets count for ${fmtR(safe)}. The ${fmtR(shortfall)} gap is exposed to market falls; a ${fmtP(MODEL.goalCrash * 100, 0)} drop would cost about ${fmtR(shortfall * MODEL.goalCrash)}.`
      : need ? `Safe assets of ${fmtR(safe)} cover the ${fmtR(need)} due soon.` : 'No goals fall due within three years.',
    steps: ['Ring-fence the near-term goal amount in liquid funds, short-term debt or fixed deposits.',
            'Move it out of equity now, in stages if the market looks unfavourable.'],
    caution: 'Debt funds are not risk free. Match the fund’s maturity profile to the date you need the money.',
  }));

  // 5 ULIP
  const ulipFlag = by.ulip > 0 && ulipAvg > MODEL.ulipFlag;
  const ulipSave = by.ulip * Math.max(0, ulipAvg - MODEL.ulipBench) / 100;
  issues.push(issue('ulip', ulipFlag, {
    annual: ulipSave,
    facts: [['ULIP value', fmtR(by.ulip)], ['Average yearly charge', by.ulip ? fmtP(ulipAvg, 2) : 'n/a'],
            ['Comparable direct fund (assumed)', fmtP(MODEL.ulipBench, 2)]],
    evidence: ulipFlag
      ? `${fmtR(by.ulip)} is in ULIPs charging about ${fmtP(ulipAvg, 2)} a year. A comparable direct fund at ${fmtP(MODEL.ulipBench, 2)} would save around ${fmtR(ulipSave)} a year.`
      : by.ulip ? 'ULIP charges are not unusually high.' : 'No ULIP holdings.',
    steps: ['Read the policy document for lock-in end, surrender charges and the life cover included.',
            'If the lock-in is over, compare exiting with staying, then replace cover with a separate term plan if needed.'],
    caution: 'Surrender charges, lost insurance cover and tax treatment can change the answer. Check them before exiting.',
  }));

  // 6 tax-loss harvesting
  const taxFlag = tlh === 'none' && by.core + by.midsmall + by.intl >= 5e5;
  const taxSave = MODEL.ltcgExempt * MODEL.ltcgRate / 100;
  issues.push(issue('tax', taxFlag, {
    annual: taxSave,
    facts: [['Tax-loss harvesting practice', { none: 'never done', sometimes: 'sometimes', systematic: 'systematic' }[tlh]],
            ['Equity fund holdings', fmtR(by.core + by.midsmall + by.intl)],
            ['Assumed yearly LTCG exemption', fmtR(MODEL.ltcgExempt) + ` at ${MODEL.ltcgRate}% above it`]],
    evidence: taxFlag
      ? `Booking up to ${fmtR(MODEL.ltcgExempt)} of gains each year and re-buying can save up to ${fmtR(taxSave)} in tax a year, if the gains exist.`
      : tlh === 'none' ? 'Equity holdings are too small for this to matter much.' : 'Gains are already being managed against the exemption.',
    steps: ['Each year, sell units with up to the exempt amount of gains and buy them back to raise the cost price.',
            'Keep a simple record of purchase dates and gains per fund.'],
    caution: 'Tax rules change. Check the current exemption and rates. The saving is a ceiling and depends on the gains you actually hold.',
  }));

  // 7 idle cash
  const cashFlag = excessCash / total >= 0.02 && ret > MODEL.cashYield;
  const cashDrag = excessCash * (ret - MODEL.cashYield) / 100;
  issues.push(issue('cash', cashFlag, {
    annual: cashDrag,
    facts: [['Cash & savings', `${fmtR(by.cash)} (${fmtP(cashPctRaw, 1)})`],
            ['Normal buffer', `${fmtP(MODEL.cashKeep, 0)} of the portfolio, or near-term goal needs if higher`]],
    evidence: cashFlag
      ? `${fmtR(excessCash)} of cash is above the buffer. Earning ${fmtP(MODEL.cashYield)} instead of ${fmtP(ret)} costs about ${fmtR(cashDrag)} a year.`
      : 'Cash is within a normal buffer or is earmarked for near-term goals.',
    steps: ['Keep three to six months of expenses in cash and liquid funds.', 'Put the rest to work through a monthly SIP.'],
  }));

  // 8 physical gold
  const goldFlag = goldPct >= MODEL.goldFlag;
  issues.push(issue('gold', goldFlag, {
    annual: by.gold * MODEL.goldDrag / 100,
    facts: [['Physical gold', `${fmtR(by.gold)} (${fmtP(goldPct, 1)})`], ['Assumed yearly holding cost', fmtP(MODEL.goldDrag, 1)]],
    evidence: goldFlag
      ? `${fmtP(goldPct, 1)} of the portfolio is physical gold. Storage, purity checks and the buy-sell spread cost roughly ${fmtP(MODEL.goldDrag, 1)} a year, about ${fmtR(by.gold * MODEL.goldDrag / 100)}.`
      : 'Physical gold is a small share of the portfolio.',
    steps: ['Decide how much gold you want as a share of the portfolio, often a small slice.',
            'Hold new gold through an ETF or fund. Existing Sovereign Gold Bonds can be held to maturity or sold on the exchange.'],
    caution: 'Selling jewellery loses making charges, and tax may apply. Keep what you value for non-financial reasons. Check the current status of Sovereign Gold Bonds.',
  }));

  // 9 concentration
  const concFlag = maxConc > MODEL.concLimit;
  issues.push(issue('conc', concFlag, {
    annual: 0, risk: Math.max(0, (top.amt - total * MODEL.concLimit / 100) * MODEL.crashHit),
    facts: [['Largest holding', `${top.name}: ${fmtR(top.amt)}`], ['Share of portfolio', fmtP(maxConc, 1)]],
    evidence: concFlag
      ? `${top.name} is ${fmtP(maxConc, 1)} of the portfolio, above the ${MODEL.concLimit}% guide. A ${fmtP(MODEL.crashHit * 100, 0)} fall in it beyond the limit would cost about ${fmtR((top.amt - total * MODEL.concLimit / 100) * MODEL.crashHit)}.`
      : `The largest holding is ${fmtP(maxConc, 1)}, under the ${MODEL.concLimit}% guide.`,
    steps: ['Trim the holding toward the limit and spread the money across other asset classes.'],
  }));

  // 10 advisory fee
  const advFlag = adv > MODEL.advisoryFlag;
  issues.push(issue('advisory', advFlag, {
    annual: total * Math.max(0, adv - MODEL.advisoryBench) / 100,
    facts: [['Advisory fee', `${fmtP(adv, 2)} a year (${fmtR(total * adv / 100)})`], ['Benchmark used here', fmtP(MODEL.advisoryBench, 2)]],
    evidence: advFlag
      ? `A ${fmtP(adv, 2)} fee costs ${fmtR(total * adv / 100)} a year. Bringing it to ${fmtP(MODEL.advisoryBench, 2)} would save about ${fmtR(total * (adv - MODEL.advisoryBench) / 100)}.`
      : 'The advisory fee is at or below the benchmark.',
    steps: ['Ask what the fee covers and compare it with a flat-fee registered investment adviser.'],
    caution: 'If you also hold regular plans, you may be paying the adviser twice. Ask for a written fee breakdown.',
  }));

  const flagged = issues.filter(i => i.flagged);
  return {
    empty: false, total, by, eq, eqPct, ideal, gap, wTer, totalCost, excess, groups, maxConc, top,
    near: { need, safe, shortfall }, nFunds, issues, flagged, scores, overall, grade: gradeFor(overall),
    annualTotal: sum(flagged, i => i.annual), impactTotal: sum(flagged, i => i.impact), riskTotal: sum(flagged, i => i.risk),
    drivers: {
      S: `Equity ${fmtP(eqPct, 0)} vs reference ${fmtP(ideal, 0)}`,
      C: `All-in cost ${fmtP(totalCost, 2)} (funds ${fmtP(wTer, 2)} + advice ${fmtP(adv, 2)})`,
      O: `${excess} surplus fund${excess === 1 ? '' : 's'} · largest holding ${fmtP(maxConc, 0)}`,
      R: shortfall > 0 ? `${fmtR(shortfall)} of near-term goals not in safe assets` : 'Near-term goals covered',
      E: `Tax-loss harvesting: ${tlh} · gold ${fmtP(goldPct, 0)} · idle cash ${fmtR(excessCash)}`,
    },
  };
}

/** Action plan: flagged issues sorted by urgency then yearly impact. */
function buildPlan(a) {
  const rank = { high: 0, med: 1, low: 2 };
  const urg = { high: ['Immediate', 'within 30 days'], med: ['Near-term', 'within 3 months'], low: ['Ongoing', 'at the next review'] };
  return a.flagged.map(i => ({ id: i.id, title: i.title, cat: i.cat, severity: i.severity, urgency: urg[i.severity][0],
      window: urg[i.severity][1], annual: i.annual, impact: i.impact, risk: i.risk, steps: i.steps, caution: i.caution }))
    .sort((x, y) => rank[x.severity] - rank[y.severity] || (y.annual + y.risk) - (x.annual + x.risk));
}

/* ---------- the detective game ---------- */

function scoreRound(a, answers) {
  const res = {};
  let correct = 0, falseAlarms = 0, missed = 0, spotted = 0, stakeTotal = 0;
  a.issues.forEach(i => {
    const said = answers[i.id], ok = (said === 'issue') === i.flagged;
    res[i.id] = { flagged: i.flagged, said, correct: ok, cat: i.cat };
    if (ok) correct++; else if (said === 'issue') falseAlarms++; else missed++;
    if (i.flagged) { stakeTotal += i.stake; if (ok) spotted += i.stake; }
  });
  const total = a.issues.length, perfect = total > 0 && correct === total;
  const xp = correct * 30 + (falseAlarms === 0 ? 20 : 0) + (perfect ? 50 : 0);
  return { correct, total, falseAlarms, missed, spotted, stakeTotal, perfect, xp, res };
}

const LEVELS = [
  { min: 0, title: 'Review Trainee' }, { min: 150, title: 'Junior Analyst' }, { min: 400, title: 'Portfolio Analyst' },
  { min: 800, title: 'Senior Analyst' }, { min: 1300, title: 'Lead Analyst' }, { min: 2000, title: 'Review Director' },
  { min: 3000, title: 'Second Opinion Expert' },
];
function levelFor(xp) {
  let idx = 0;
  LEVELS.forEach((l, i) => { if (xp >= l.min) idx = i; });
  const next = LEVELS[idx + 1] || null;
  const pct = next ? (xp - LEVELS[idx].min) / (next.min - LEVELS[idx].min) * 100 : 100;
  return { idx, title: LEVELS[idx].title, min: LEVELS[idx].min, next, pct };
}

const allCat = (h, cat) => { const r = Object.values(h.res).filter(x => x.cat === cat); return r.length > 0 && r.every(x => x.correct); };
const ACH = [
  { id: 'first',   name: 'First Case',        desc: 'Finish one portfolio review',                 test: H => H.length >= 1 },
  { id: 'sharp',   name: 'Sharp Eye',         desc: 'Get 8 or more calls right in a case',         test: H => H.some(h => h.correct >= 8) },
  { id: 'perfect', name: 'Flawless',          desc: 'Get every call right in a case',              test: H => H.some(h => h.total > 0 && h.correct === h.total) },
  { id: 'clean',   name: 'No False Alarms',   desc: 'Review a case with real issues and cry wolf zero times', test: H => H.some(h => h.falseAlarms === 0 && Object.values(h.res).some(r => r.flagged)) },
  { id: 'cost',    name: 'Cost Detective',    desc: 'Get every cost check right in one case',      test: H => H.some(h => allCat(h, 'C')) },
  { id: 'risk',    name: 'Risk Spotter',      desc: 'Get the allocation and goal checks right',    test: H => H.some(h => h.res.alloc && h.res.goals && h.res.alloc.correct && h.res.goals.correct) },
  { id: 'veteran', name: 'Veteran',           desc: 'Complete 3 cases',                            test: H => H.length >= 3 },
  { id: 'master',  name: 'Master Detective',  desc: 'Score 3 flawless cases',                      test: H => H.filter(h => h.total > 0 && h.correct === h.total).length >= 3 },
];
const achievementsFor = H => ACH.map(a => ({ id: a.id, name: a.name, desc: a.desc, ok: !!a.test(H) }));

function catAccuracy(H) {
  const out = {};
  Object.keys(SCORE_CATS).forEach(k => out[k] = { ok: 0, n: 0 });
  H.forEach(h => Object.values(h.res).forEach(r => { out[r.cat].n++; if (r.correct) out[r.cat].ok++; }));
  return out;
}
