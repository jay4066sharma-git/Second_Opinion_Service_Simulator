# Portfolio Detective

A second-opinion portfolio review simulator. Enter a portfolio (or load the sample case), get a **SCORE card**, run ten rule-based checks, play a detective round where you spot the issues yourself, then get a prioritised **action plan**.

Runs entirely in the browser. No sign-up, no server, no data leaves your device.

**Live demo:** https://YOUR-USERNAME.github.io/REPO-NAME/

![Portfolio and SCORE card](assets/screenshot.png)
![Investigate round with results](assets/screenshot-investigate.png)

## What it does

| Tab | What you get |
|---|---|
| **Portfolio & scorecard** | Editable client profile, holdings and goals. A live 0-100 score across five SCORE categories, a radar chart and an allocation bar. |
| **Investigate** | Ten checks, each with the relevant numbers. Mark each one *Issue* or *Fine*, submit, and see which calls were right, with evidence and the money at stake. |
| **Action plan** | Flagged issues ranked by urgency, with yearly cost, compounded 20-year impact, practical steps and cautions. Export as CSV or print to PDF. |
| **Case record** | XP, levels, accuracy per SCORE category, achievements and case history, saved in your browser. |

Every number is calculated from the holdings you enter. Edit a holding and the score, the issues and the plan all change.

## The SCORE framework

| | Category | What it measures |
|---|---|---|
| **S** | Suitability | Equity share against a reference of 110 − age, adjusted ±10 for risk appetite |
| **C** | Costs | Weighted fund cost plus advisory fee, against 0.8% |
| **O** | Optimisation | Surplus funds per group and any single holding over 25% |
| **R** | Risk | Near-term goal money outside safe assets, plus equity above the reference |
| **E** | Efficiency | Tax-loss harvesting, idle cash and physical gold |

Overall = S 20% + C 25% + O 15% + R 25% + E 15%. Grades: 80+ Excellent, 65+ Good, 50+ Fair, below that Needs Attention.

## The ten checks

Regular vs direct plans · Fund overlap · Equity allocation vs age · Near-term goal cover · ULIP charges · Tax-loss harvesting · Idle cash · Physical gold · Single-holding concentration · Advisory fee

## Assumptions (please read)

This is a teaching tool, so the rules are simple and visible. All of them are constants at the top of [`js/model.js`](js/model.js):

- Regular vs direct cost gap, expected return and advisory fee are inputs you can change.
- The 110 − age reference, the 35% equity fall, the 30% near-term goal drawdown, the 0.8% gold holding cost and the 0.5% comparable-fund cost for ULIPs are assumptions, not market data.
- Tax figures (₹1.25 lakh yearly LTCG exemption, 12.5% rate) reflect rules at the time of writing. **Tax rules change; verify current ones.**
- Overlap is estimated from fund counts, not from the actual stocks each fund holds.
- ULIPs are treated as equity-linked.

Savings are compounded as a yearly amount at your expected return over 20 years.

> **Not investment advice.** This is an educational simulator. It does not know your full situation. Speak to a SEBI-registered investment adviser before acting on anything here.

## Run it locally

No build step.

```bash
git clone https://github.com/YOUR-USERNAME/REPO-NAME.git
cd REPO-NAME
# open index.html in a browser, or:
npx serve .
```

## Tests

The scoring and issue engine is pure JavaScript with no DOM access, tested in Node:

```bash
npm test
```

Checks include: the sample case flags the expected issues, a clean direct/index portfolio flags nothing, totals add up, scores stay inside 0-100, empty portfolios are handled, overlap and regular-plan savings are not double counted, and XP, levels and achievements behave. GitHub Actions runs them on every push.

## Project structure

```
index.html
css/styles.css
js/
  util.js        helpers and Indian money formatting
  model.js       the review engine: scores, ten checks, plan, XP and levels (pure)
  sample.js      worked example case and a clean case
  state.js       state and localStorage persistence
  charts.js      radar, allocation bar, horizontal bars (hand-written SVG/HTML)
  ui-*.js        one file per tab
  main.js        tab routing
tests/model.test.js
.github/workflows/test.yml
```

Vanilla HTML, CSS and JavaScript. No framework, no CDN, no tracking.

## Deploy on GitHub Pages

Settings → Pages → Deploy from a branch → `main` / `/ (root)`. Then replace `YOUR-USERNAME/REPO-NAME` in this README with your own.

## Licence

MIT. See [LICENSE](LICENSE).
