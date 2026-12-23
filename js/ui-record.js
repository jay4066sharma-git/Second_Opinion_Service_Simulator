'use strict';
/* Tab 4: analyst record, achievements and history. */

function renderRecord() {
  const R = S.record, lv = levelFor(R.xp), H = R.history, el = $('#record');
  const cases = H.length, correct = H.reduce((s, h) => s + h.correct, 0), calls = H.reduce((s, h) => s + h.total, 0);
  const acc = catAccuracy(H);
  const accBars = Object.keys(SCORE_CATS).map(k => {
    const p = acc[k].n ? acc[k].ok / acc[k].n * 100 : 0;
    return `<div class="sbar"><div class="sbar-h"><span><b>${k}</b> ${SCORE_CATS[k]}</span><b>${acc[k].n ? `${acc[k].ok}/${acc[k].n}` : 'no data'}</b></div>
      <div class="track"><div class="fill" style="width:${p}%;background:${scoreColor(p)}"></div></div></div>`;
  }).join('');
  const ach = achievementsFor(H).map(a => `<div class="ach ${a.ok ? 'on' : ''}"><div class="ach-i">${a.ok ? '✓' : '•'}</div><div><b>${esc(a.name)}</b><span>${esc(a.desc)}</span></div></div>`).join('');
  const hist = H.length ? `<table class="tbl"><thead><tr><th>Date</th><th>Case</th><th>Calls</th><th>False alarms</th><th>XP</th></tr></thead><tbody>` +
    H.slice().reverse().slice(0, 12).map(h => `<tr><td>${new Date(h.ts).toLocaleDateString('en-IN')}</td><td>${esc(h.name)}</td><td>${h.correct}/${h.total}</td><td>${h.falseAlarms}</td><td>+${h.xp}</td></tr>`).join('') +
    `</tbody></table>` : `<p class="muted">No cases scored yet. Finish a review on the Investigate tab.</p>`;
  const ladder = LEVELS.map((l, i) => `<li class="${i === lv.idx ? 'cur' : i < lv.idx ? 'past' : ''}"><b>${i + 1}</b><span>${l.title}</span><em>${l.min.toLocaleString('en-IN')}+ XP</em></li>`).join('');
  el.innerHTML = `
    <div class="card lvl">
      <div><span class="muted small">Current level</span><h2>${lv.title}</h2>
        <div class="track"><div class="fill" style="width:${lv.pct}%;background:var(--acc)"></div></div>
        <div class="muted small">${R.xp} XP${lv.next ? ` · ${lv.next.min - R.xp} to ${lv.next.title}` : ' · top level'}</div></div>
      <div class="kpis"><div><span>Cases</span><b>${cases}</b></div><div><span>Calls right</span><b>${calls ? Math.round(correct / calls * 100) : 0}%</b></div></div>
    </div>
    <div class="two"><div class="card"><h3>Accuracy by SCORE category</h3>${accBars}</div>
      <div class="card"><h3>Levels</h3><ol class="ladder">${ladder}</ol></div></div>
    <div class="card"><h3>Achievements</h3><div class="ach-grid">${ach}</div></div>
    <div class="card"><h3>Recent cases</h3>${hist}
      <div class="row-actions"><button class="btn danger" data-act="reset">Reset record</button></div></div>`;
}

function initRecord() {
  $('#record').addEventListener('click', e => {
    if (e.target.closest('[data-act="reset"]') && confirm('Reset your XP, level and case history? The portfolio you are editing is kept.')) {
      resetRecord(); renderRecord(); renderHeader();
    }
  });
}
