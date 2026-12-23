'use strict';
/* Tab 2: the detective round. Mark each check Issue or Fine, submit, then see the evidence. */

function renderInvestigate() {
  const a = analyze(S), el = $('#investigate');
  if (a.empty) { el.innerHTML = `<div class="card empty">Add holdings on the Portfolio tab first.</div>`; return; }
  const answered = a.issues.filter(i => S.answers[i.id]).length, n = a.issues.length, done = S.submitted && S.last;
  let head = '';
  if (done) {
    const L = S.last, lv = levelFor(S.record.xp);
    head = `<div class="card result">
      <div class="res-grid">
        <div><span>Correct calls</span><b>${L.correct}/${L.total}</b></div>
        <div><span>False alarms</span><b>${L.falseAlarms}</b></div>
        <div><span>Missed issues</span><b>${L.missed}</b></div>
        <div><span>Wealth at stake spotted</span><b>${fmtR(L.spotted)}<small> of ${fmtR(L.stakeTotal)}</small></b></div>
      </div>
      <p class="xpline">${L.already ? 'You have already scored this exact case, so no new XP this time. Change the portfolio to review a new one.'
        : `<b>+${L.xpGain} XP</b> · ${lv.title}${L.levelUp ? ' · <span class="up">Level up!</span>' : ''}`}</p>
      <button class="btn" data-act="again">Review again</button></div>`;
  } else {
    head = `<div class="card">
      <div class="prog-h"><span>${answered} of ${n} checks answered</span><span class="muted">Use the numbers on each card, then call it.</span></div>
      <div class="track"><div class="fill" style="width:${answered / n * 100}%;background:var(--acc)"></div></div></div>`;
  }
  const cards = a.issues.map(i => {
    const said = S.answers[i.id], r = done ? S.last.res[i.id] : null;
    const facts = i.facts.map(([k, v]) => `<div class="fact"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('');
    const btn = (v, label) => `<button class="ans ${said === v ? 'on a-' + v : ''}" data-id="${i.id}" data-v="${v}" ${done ? 'disabled' : ''}>${label}</button>`;
    let reveal = '';
    if (done) {
      const money = i.flagged ? (i.annual > 0 ? `<div class="imp">${fmtR(i.annual)} a year · ${fmtR(i.impact)} over ${MODEL.impactYears} years</div>`
        : i.risk > 0 ? `<div class="imp">Risk exposure: about ${fmtR(i.risk)}</div>` : '') : '';
      reveal = `<div class="reveal ${r.correct ? 'ok' : 'bad'}">
        <b>${r.correct ? 'Correct' : 'Not quite'}: this is ${i.flagged ? 'an issue' : 'fine'}.</b>
        <p>${esc(i.evidence)}</p>${money}</div>`;
    }
    return `<div class="card issue ${done ? (r.correct ? 'is-ok' : 'is-bad') : ''}">
      <div class="issue-h"><span class="cat-chip">${i.cat}</span><div><h3>${esc(i.title)}</h3><p class="muted">${esc(i.q)}</p></div></div>
      <div class="facts">${facts}</div>
      <div class="ans-row">${btn('issue', 'Issue')}${btn('fine', 'Fine')}</div>${reveal}</div>`;
  }).join('');
  const foot = done ? '' : `<div class="submit-row"><button class="btn primary" data-act="submit" ${answered < n ? 'disabled' : ''}>Submit my review</button>
    <span class="muted small">${answered < n ? `${n - answered} to go` : 'Ready'}</span></div>`;
  el.innerHTML = head + `<div class="grid-issues">${cards}</div>` + foot;
}

function initInvestigate() {
  $('#investigate').addEventListener('click', e => {
    const ans = e.target.closest('.ans');
    if (ans && !ans.disabled) { S.answers[ans.dataset.id] = ans.dataset.v; saveState(); renderInvestigate(); return; }
    const act = e.target.closest('[data-act]');
    if (!act) return;
    if (act.dataset.act === 'submit') { submitRound(); renderInvestigate(); renderHeader(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    if (act.dataset.act === 'again') { S.answers = {}; S.submitted = false; S.last = null; saveState(); renderInvestigate(); window.scrollTo({ top: 0 }); }
  });
}
