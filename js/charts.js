'use strict';
/* Small hand-written SVG / HTML charts. No chart library. */

const CAT_COLORS = {
  core: '#4c9aff', midsmall: '#8b8bff', intl: '#22d3ee', debt: '#34d399', short: '#86efac',
  ulip: '#f472b6', gold: '#fbbf24', goldfund: '#fcd34d', cash: '#94a3b8',
};
const scoreColor = s => s >= 70 ? '#059669' : s >= 50 ? '#d97706' : '#dc2626';

/** Five-axis radar for the SCORE framework. scores = {S,C,O,R,E} */
function radar(scores) {
  const cx = 160, cy = 138, R = 92, keys = Object.keys(SCORE_CATS), n = keys.length;
  const pt = (i, v) => {
    const ang = -Math.PI / 2 + i * 2 * Math.PI / n;
    return [cx + Math.cos(ang) * R * v / 100, cy + Math.sin(ang) * R * v / 100];
  };
  const ring = v => keys.map((_, i) => pt(i, v).join(',')).join(' ');
  let g = [25, 50, 75, 100].map(v => `<polygon points="${ring(v)}" fill="none" stroke="#d3deed" stroke-width="1"/>`).join('');
  g += keys.map((_, i) => { const [x, y] = pt(i, 100); return `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#d3deed"/>`; }).join('');
  const poly = keys.map((k, i) => pt(i, scores[k]).join(',')).join(' ');
  g += `<polygon points="${poly}" fill="rgba(29,111,216,.18)" stroke="#1d6fd8" stroke-width="2"/>`;
  g += keys.map((k, i) => {
    const [x, y] = pt(i, scores[k]), [lx, ly] = pt(i, 124);
    return `<circle cx="${x}" cy="${y}" r="4" fill="${scoreColor(scores[k])}"><title>${SCORE_CATS[k]}: ${Math.round(scores[k])}/100</title></circle>` +
      `<text x="${lx}" y="${ly}" text-anchor="middle" dominant-baseline="middle" font-size="14" fill="#4a5f7d">${SCORE_CATS[k]}</text>`;
  }).join('');
  return `<svg viewBox="10 10 300 250" role="img" aria-label="Radar chart of the five SCORE categories">${g}</svg>`;
}

/** Stacked allocation bar + legend. */
function allocationBar(by, total) {
  const keys = Object.keys(by).filter(k => by[k] > 0);
  const seg = keys.map(k => `<span style="width:${by[k] / total * 100}%;background:${CAT_COLORS[k]}" title="${esc(CATS[k].label)}: ${fmtR(by[k])} (${fmtP(by[k] / total * 100, 0)})"></span>`).join('');
  const leg = keys.map(k => `<li><i style="background:${CAT_COLORS[k]}"></i>${esc(CATS[k].label)} <b>${fmtP(by[k] / total * 100, 0)}</b></li>`).join('');
  return `<div class="stack">${seg}</div><ul class="legend">${leg}</ul>`;
}

/** Horizontal bars. items = [{label, val, text, color}] */
function hbars(items) {
  const max = Math.max(...items.map(i => i.val), 1);
  return `<div class="hbars">` + items.map(i =>
    `<div class="hb"><div class="hb-l">${esc(i.label)}</div><div class="hb-t"><div class="hb-f" style="width:${Math.max(2, i.val / max * 100)}%;background:${i.color}"></div></div><div class="hb-v">${esc(i.text)}</div></div>`).join('') + `</div>`;
}
