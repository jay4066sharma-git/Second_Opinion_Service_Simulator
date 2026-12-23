'use strict';
/* Small helpers shared by the model and the UI. No DOM access at load time. */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const num = v => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sum = (arr, f = x => x) => arr.reduce((s, x) => s + f(x), 0);

/** Indian-style money: 12,345 / 4.2 L / 1.25 Cr */
function fmtR(n) {
  n = Math.round(n || 0);
  const a = Math.abs(n), s = n < 0 ? '-' : '';
  if (a >= 1e7) return s + '₹' + (a / 1e7).toFixed(2) + ' Cr';
  if (a >= 1e5) return s + '₹' + (a / 1e5).toFixed(1) + ' L';
  return s + '₹' + a.toLocaleString('en-IN');
}
const fmtP = (n, d = 1) => (+n || 0).toFixed(d) + '%';

/** Tiny deterministic string hash (djb2) used to recognise a repeated case. */
function hashStr(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
