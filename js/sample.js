'use strict';
/* Worked example: a fictional client with a portfolio full of typical problems. */

let _uid = 0;
const uid = () => 'h' + (++_uid) + Date.now().toString(36).slice(-3);

function sampleCase() {
  const f = (name, cat, plan, amt, ter) => ({ id: uid(), name, cat, plan, amt, ter });
  return {
    client: { name: 'Vikram Mehta', age: 52, risk: 1, advFee: 1.0, tlh: 'none', ret: 10, gap: 0.8 },
    holdings: [
      f('Large Cap Fund A', 'core', 'regular', 9, 1.7),
      f('Large Cap Fund B', 'core', 'regular', 8, 1.8),
      f('Flexi Cap Fund A', 'core', 'regular', 10, 1.75),
      f('Flexi Cap Fund B', 'core', 'regular', 7, 1.8),
      f('Large & Mid Cap Fund', 'core', 'regular', 6, 1.8),
      f('Nifty 50 Index Fund', 'core', 'direct', 5, 0.2),
      f('Focused Fund', 'core', 'regular', 4, 1.8),
      f('Mid Cap Fund A', 'midsmall', 'regular', 7, 1.7),
      f('Mid Cap Fund B', 'midsmall', 'regular', 6, 1.8),
      f('Small Cap Fund A', 'midsmall', 'regular', 5, 1.9),
      f('Small Cap Fund B', 'midsmall', 'direct', 4, 0.7),
      f('Technology Fund', 'midsmall', 'regular', 4, 2.0),
      f('US Equity Fund', 'intl', 'regular', 5, 1.6),
      f('Global Equity Fund', 'intl', 'regular', 3, 1.7),
      f('Corporate Bond Fund', 'debt', 'regular', 10, 0.7),
      f('Gilt Fund', 'debt', 'regular', 8, 0.6),
      f('ULIP Policy 1', 'ulip', 'na', 5, 2.8),
      f('ULIP Policy 2', 'ulip', 'na', 5, 2.8),
      f('ULIP Policy 3', 'ulip', 'na', 5, 2.8),
      f('Gold coins & jewellery', 'gold', 'na', 18, 0),
      f('Savings account', 'cash', 'na', 8, 0),
    ],
    goals: [
      { name: 'Child education', amt: 25, years: 3 },
      { name: 'Retirement corpus', amt: 120, years: 8 },
    ],
  };
}

/** A tidy portfolio that should raise no flags for a 40-year-old with a moderate appetite. */
function cleanCase() {
  const f = (name, cat, plan, amt, ter) => ({ id: uid(), name, cat, plan, amt, ter });
  return {
    client: { name: 'Clean case', age: 40, risk: 1, advFee: 0.5, tlh: 'systematic', ret: 10, gap: 0.8 },
    holdings: [
      f('Nifty 50 Index Fund', 'core', 'direct', 20, 0.2),
      f('Flexi Cap Fund', 'core', 'direct', 15, 0.7),
      f('Mid Cap Fund', 'midsmall', 'direct', 10, 0.7),
      f('US Index Fund', 'intl', 'direct', 8, 0.5),
      f('Short Duration Fund', 'short', 'direct', 20, 0.3),
      f('Corporate Bond Fund', 'debt', 'direct', 15, 0.3),
      f('Gold ETF', 'goldfund', 'direct', 5, 0.5),
      f('Savings account', 'cash', 'na', 3, 0),
    ],
    goals: [{ name: 'Retirement', amt: 200, years: 20 }],
  };
}
