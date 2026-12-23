'use strict';

const TABS = ['portfolio', 'investigate', 'plan', 'record'];
const RENDER = { portfolio: renderPortfolio, investigate: renderInvestigate, plan: renderPlan, record: renderRecord };
const AUTHOR = 'Jay Sharma';

function renderHeader() {
  const lv = levelFor(S.record.xp);
  $('#lvl-chip').innerHTML = `<b>${lv.title}</b><span>${S.record.xp} XP</span><div class="mini"><div style="width:${lv.pct}%"></div></div>`;
}

function showTab(t) {
  if (!TABS.includes(t)) t = 'portfolio';
  TABS.forEach(x => {
    $('#tab-' + x).hidden = x !== t;
    const b = $(`[data-tab="${x}"]`);
    b.classList.toggle('on', x === t);
    b.setAttribute('aria-selected', x === t);
  });
  RENDER[t]();
  try { history.replaceState(null, '', '#' + t); } catch (e) { /* file:// may block this */ }
}

document.addEventListener('DOMContentLoaded', () => {
  $('#year').textContent = new Date().getFullYear();
  $('#author').textContent = AUTHOR;
  $$('[data-tab]').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
  initPortfolio(); initInvestigate(); initPlan(); initRecord();
  renderHeader();
  showTab(location.hash.slice(1) || 'portfolio');
});
