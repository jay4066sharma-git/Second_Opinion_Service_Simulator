'use strict';
/* Tab 3: action plan generated from the flagged issues. */

const SEV_COLOR = { high: '#dc2626', med: '#d97706', low: '#1d6fd8' };

function renderPlan() {
  const a = analyze(S), el = $('#plan');
  if (a.empty) { el.innerHTML = `<div class="card empty">Add holdings on the Portfolio tab first.</div>`; return; }
  if (!a.flagged.length) {
    el.innerHTML = `<div class="card empty"><b>No issues flagged.</b><br>This portfolio passes all ten checks under the current assumptions.</div>` + disclaimer();
    return;
  }
  const plan = buildPlan(a);
  const stats = `<div class="stats">
    <div class="stat"><span>Issues flagged</span><b>${a.flagged.length}</b></div>
    <div class="stat"><span>Yearly leakage</span><b>${fmtR(a.annualTotal)}</b></div>
    <div class="stat"><span>${MODEL.impactYears}-year impact</span><b>${fmtR(a.impactTotal)}</b></div>
    <div class="stat"><span>Risk exposure</span><b>${fmtR(a.riskTotal)}</b></div></div>`;
  const chartItems = plan.filter(p => p.impact > 0).sort((x, y) => y.impact - x.impact)
    .map(p => ({ label: p.title, val: p.impact, text: fmtR(p.impact), color: SEV_COLOR[p.severity] }));
  const chart = chartItems.length ? `<div class="card"><h3>${MODEL.impactYears}-year cost of each leak</h3>
    <p class="muted small">Yearly saving compounded at ${fmtP(S.client.ret)} a year. Issues that are about risk, not cost, are listed below.</p>${hbars(chartItems)}</div>` : '';
  const list = plan.map((p, n) => `
    <div class="card rec">
      <div class="rec-n" style="background:${SEV_COLOR[p.severity]}">${n + 1}</div>
      <div class="rec-b">
        <div class="rec-h"><h3>${esc(p.title)}</h3><span class="pill ${p.severity}">${p.urgency} · ${p.window}</span><span class="cat-chip">${p.cat}</span></div>
        <div class="rec-m">${p.annual > 0 ? `<span>${fmtR(p.annual)} a year</span><span>${fmtR(p.impact)} over ${MODEL.impactYears} years</span>` : ''}${p.risk > 0 ? `<span>Risk exposure ${fmtR(p.risk)}</span>` : ''}</div>
        <ol>${p.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
        ${p.caution ? `<p class="caution">${esc(p.caution)}</p>` : ''}
      </div></div>`).join('');
  el.innerHTML = stats + chart +
    `<div class="row-actions no-print"><button class="btn" data-act="csv">Download CSV</button><button class="btn" data-act="print">Print / save PDF</button></div>` +
    `<h2 class="sec">Action plan for ${esc(S.client.name || 'this case')}</h2>` + list + disclaimer();
}

const disclaimer = () => `<p class="disclaimer">Educational simulator. These figures use simple, stated assumptions and are not personalised investment, tax or legal advice. Rules and rates change, so check current ones and speak to a SEBI-registered investment adviser before acting.</p>`;

function planCsv() {
  const a = analyze(S), plan = buildPlan(a);
  const q = v => `"${String(v).replace(/"/g, '""')}"`;
  const rows = [['Priority', 'Issue', 'Urgency', 'Yearly impact (INR)', `${MODEL.impactYears}-year impact (INR)`, 'Risk exposure (INR)']]
    .concat(plan.map((p, i) => [i + 1, p.title, `${p.urgency} (${p.window})`, Math.round(p.annual), Math.round(p.impact), Math.round(p.risk)]));
  return rows.map(r => r.map(q).join(',')).join('\n');
}

function initPlan() {
  $('#plan').addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'print') window.print();
    if (b.dataset.act === 'csv') {
      const url = URL.createObjectURL(new Blob([planCsv()], { type: 'text/csv' }));
      const link = document.createElement('a');
      link.href = url; link.download = 'action-plan.csv'; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  });
}
