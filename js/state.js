'use strict';
/* App state and persistence (localStorage). */

const STATE_KEY = 'portfoliodetective_state_v1';

function freshState() {
  const s = sampleCase();
  return { ...s, answers: {}, submitted: false, last: null, record: { xp: 0, history: [] } };
}

function loadState() {
  try {
    const raw = JSON.parse(localStorage.getItem(STATE_KEY));
    if (raw && raw.client && Array.isArray(raw.holdings) && Array.isArray(raw.goals)) {
      raw.answers = raw.answers || {};
      raw.record = raw.record && Array.isArray(raw.record.history) ? raw.record : { xp: 0, history: [] };
      return raw;
    }
  } catch (e) { /* first run or storage blocked */ }
  return freshState();
}

let S = loadState();

function saveState() {
  try { localStorage.setItem(STATE_KEY, JSON.stringify(S)); } catch (e) { /* storage may be unavailable */ }
}

/** Replace the case being reviewed but keep the analyst's record. */
function setCase(c) {
  S.client = c.client; S.holdings = c.holdings; S.goals = c.goals;
  S.answers = {}; S.submitted = false; S.last = null;
  saveState();
}

/** Called after any edit to the portfolio. Editing after scoring starts a fresh round. */
function touch() {
  if (S.submitted) { S.answers = {}; S.submitted = false; S.last = null; }
  saveState();
}

function caseSignature() {
  return hashStr(JSON.stringify({
    c: S.client,
    h: S.holdings.map(h => [h.name, h.cat, h.plan, h.amt, h.ter]),
    g: S.goals.map(g => [g.name, g.amt, g.years]),
  }));
}

function submitRound() {
  const a = analyze(S);
  if (a.empty) return;
  const res = scoreRound(a, S.answers);
  const sig = caseSignature();
  const already = S.record.history.some(h => h.sig === sig);
  const before = levelFor(S.record.xp).idx;
  let xpGain = 0;
  if (!already) {
    xpGain = res.xp;
    S.record.xp += xpGain;
    S.record.history.push({ ts: Date.now(), name: S.client.name || 'Unnamed case', sig, correct: res.correct, total: res.total,
      falseAlarms: res.falseAlarms, missed: res.missed, xp: xpGain, res: res.res });
  }
  S.submitted = true;
  S.last = { ...res, xpGain, already, levelUp: levelFor(S.record.xp).idx > before };
  saveState();
}

function resetRecord() {
  S.record = { xp: 0, history: [] };
  S.answers = {}; S.submitted = false; S.last = null;
  saveState();
}
