'use strict';
/* Tab 1: client inputs, holdings, goals and the live SCORE card. */

const opts = (map, cur) => Object.entries(map).map(([k, v]) => `<option value="${k}"${String(cur) === k ? ' selected' : ''}>${esc(v)}</option>`).join('');
const catLabels = () => Object.fromEntries(Object.entries(CATS).map(([k, v]) => [k, v.label]));
const PLAN_LABELS = { regular: 'Regular', direct: 'Direct', na: 'Not applicable' };

function renderPortfolio() {
  const c = S.client;
  $('#client-form').innerHTML = `
    <label class="f wide">Client / case name<input data-sec="client" data-k="name" value="${esc(c.name)}"></label>
    <label class="f">Age<input type="number" min="18" max="90" data-sec="client" data-k="age" value="${esc(c.age)}"></label>
    <label class="f">Risk appetite<select data-sec="client" data-k="risk">${opts({ 0: 'Conservative', 1: 'Moderate', 2: 'Aggressive' }, c.risk)}</select></label>
    <label class="f">Advisory fee (% a year)<input type="number" step="0.05" min="0" data-sec="client" data-k="advFee" value="${esc(c.advFee)}"></label>
    <label class="f">Tax-loss harvesting<select data-sec="client" data-k="tlh">${opts({ none: 'Never done', sometimes: 'Sometimes', systematic: 'Every year' }, c.tlh)}</select></label>
    <label class="f">Expected return (% a year)<input type="number" step="0.5" min="0" data-sec="client" data-k="ret" value="${esc(c.ret)}"></label>
    <label class="f">Regular vs direct cost gap (%)<input type="number" step="0.1" min="0" data-sec="client" data-k="gap" value="${esc(c.gap)}"></label>`;
  renderHoldings(); renderGoals(); renderScore();
}

function renderHoldings() {
  const rows = S.holdings.map((h, i) => `
    <tr>
      <td><input data-sec="holdings" data-i="${i}" data-k="name" value="${esc(h.name)}" aria-label="Holding name"></td>
      <td><select data-sec="holdings" data-i="${i}" data-k="cat" aria-label="Category">${opts(catLabels(), h.cat)}</select></td>
      <td><select data-sec="holdings" data-i="${i}" data-k="plan" aria-label="Plan type">${opts(PLAN_LABELS, h.plan)}</select></td>
      <td><input class="n" type="number" min="0" step="0.5" data-sec="holdings" data-i="${i}" data-k="amt" value="${esc(h.amt)}" aria-label="Amount in lakh"></td>
      <td><input class="n" type="number" min="0" step="0.05" data-sec="holdings" data-i="${i}" data-k="ter" value="${esc(h.ter)}" aria-label="Yearly cost percent"></td>
      <td><button class="x" data-act="rm-h" data-i="${i}" aria-label="Remove holding" title="Remove">×</button></td>
    </tr>`).join('');
  $('#holdings').innerHTML = `
    <table class="tbl"><thead><tr><th>Holding</th><th>Category</th><th>Plan</th><th>₹ lakh</th><th>Cost %</th><th></th></tr></thead>
    <tbody>${rows || '<tr><td colspan="6" class="muted">No holdings yet. Add one or load the sample case.</td></tr>'}</tbody></table>`;
}

function renderGoals() {
  const rows = S.goals.map((g, i) => `
    <tr>
      <td><input data-sec="goals" data-i="${i}" data-k="name" value="${esc(g.name)}" aria-label="Goal name"></td>
      <td><input class="n" type="number" min="0" step="1" data-sec="goals" data-i="${i}" data-k="amt" value="${esc(g.amt)}" aria-label="Goal amount in lakh"></td>
      <td><input class="n" type="number" min="0" step="1" data-sec="goals" data-i="${i}" data-k="years" value="${esc(g.years)}" aria-label="Years to goal"></td>
      <td><button class="x" data-act="rm-g" data-i="${i}" aria-label="Remove goal" title="Remove">×</button></td>
    </tr>`).join('');
  $('#goals').innerHTML = `
    <table class="tbl"><thead><tr><th>Goal</th><th>₹ lakh</th><th>Years away</th><th></th></tr></thead>
    <tbody>${rows || '<tr><td colspan="4" class="muted">No goals yet.</td></tr>'}</tbody></table>`;
}

function renderScore() {
  const a = analyze(S), el = $('#score-panel');
  if (a.empty) {
    el.innerHTML = `<div class="empty">Add holdings with an amount to see the SCORE card.</div>`;
    return;
  }
  const sc = a.scores, col = scoreColor(a.overall);
  const bars = Object.keys(SCORE_CATS).map(k => `
    <div class="sbar">
      <div class="sbar-h"><span><b>${k}</b> ${SCORE_CATS[k]}</span><b style="color:${scoreColor(sc[k])}">${Math.round(sc[k])}</b></div>
      <div class="track"><div class="fill" style="width:${sc[k]}%;background:${scoreColor(sc[k])}"></div></div>
      <div class="muted small">${esc(a.drivers[k])}</div>
    </div>`).join('');
  el.innerHTML = `
    <div class="score-top">
      <div class="ring" style="--c:${col};--p:${a.overall}"><div><b>${Math.round(a.overall)}</b><span>/100</span></div></div>
      <div>
        <div class="grade" style="color:${col}">${a.grade}</div>
        <div class="muted small">Weighted SCORE blend of five checks, computed from the holdings you entered.</div>
        <div class="kpis">
          <div><span>Portfolio</span><b>${fmtR(a.total)}</b></div>
          <div><span>Equity</span><b>${fmtP(a.eqPct, 0)}</b></div>
          <div><span>Fund cost</span><b>${fmtP(a.wTer, 2)}</b></div>
          <div><span>Issues flagged</span><b>${a.flagged.length}/10</b></div>
        </div>
      </div>
    </div>
    <div class="score-mid"><div class="radar">${radar(sc)}</div><div>${bars}</div></div>
    <h4>Allocation</h4>${allocationBar(a.by, a.total)}`;
}

function initPortfolio() {
  const root = $('#tab-portfolio');
  root.addEventListener('input', e => {
    const t = e.target, sec = t.dataset.sec;
    if (!sec) return;
    const k = t.dataset.k;
    let v = t.type === 'number' ? (t.value === '' ? '' : parseFloat(t.value)) : t.value;
    if (sec === 'client') {
      if (k === 'risk') v = +v;
      S.client[k] = v;
    } else S[sec][+t.dataset.i][k] = v;
    touch(); renderScore();
  });
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act, i = +b.dataset.i;
    if (act === 'rm-h') { S.holdings.splice(i, 1); renderHoldings(); }
    else if (act === 'rm-g') { S.goals.splice(i, 1); renderGoals(); }
    else if (act === 'add-h') { S.holdings.push({ id: uid(), name: '', cat: 'core', plan: 'direct', amt: 5, ter: 0.5 }); renderHoldings(); }
    else if (act === 'add-g') { S.goals.push({ name: '', amt: 10, years: 5 }); renderGoals(); }
    else if (act === 'sample') { setCase(sampleCase()); renderPortfolio(); renderHeader(); return; }
    else if (act === 'blank') {
      setCase({ client: { name: 'New case', age: 40, risk: 1, advFee: 0, tlh: 'none', ret: 10, gap: 0.8 }, holdings: [], goals: [] });
      renderPortfolio(); renderHeader(); return;
    }
    touch(); renderScore();
  });
}
