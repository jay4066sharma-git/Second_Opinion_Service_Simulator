# Portfolio Detective: Portfolio Review Simulator

Give an investment portfolio a structured second opinion: score it, find the hidden problems, plan the fixes and see what they are worth over 20 years.

![Scorecard](assets/screenshot.png)

## Features

| Tab | What it does |
|---|---|
| **Scorecard** | Health score out of 100 across Suitability, Costs, Optimisation, Risk and Efficiency. |
| **Issue Audit** | Guess how serious each finding is, then reveal it and see your analyst rank. |
| **Action Plan** | Actions ordered by priority, with timing and estimated yearly benefit. |
| **Long-term Impact** | Wealth over 20 years as it is now and after the actions. |

![Issue audit](assets/screenshot-audit.png)

## Structure

`index.html`, `css/styles.css`, `js/` (util, model, charts, main), `tests/`, `assets/`.

## Run and test

Open `index.html` in a browser. No build step or dependencies. Run `npm test` for the model tests. To deploy, use GitHub Pages from `main` / `(root)`.

## Limitations

Assumptions are simplified: 11% gross return, an age-based equity guide, typical product charges and fund overlap inferred from the number of funds. Educational use only, not investment or tax advice.

## License

MIT. See [LICENSE](LICENSE).
