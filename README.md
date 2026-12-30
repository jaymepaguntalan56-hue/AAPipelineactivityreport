# Pipeline Activity Dashboard

Interactive business-intelligence dashboard for the weekly Pipeline Activity Report:
deal intake, screening, outreach, underwriting, investment-committee review and Zoho CRM activity.
Organized like the workbook: Pipeline Report, Zoho Deals (can be hidden), Dead Report and Active Pipeline. Choose any date range, or drill into a single week, and every metric, chart and table updates.

**Author:** _your name_

## Tech stack

| Layer | Technology |
|---|---|
| Front end | HTML5, CSS3 (custom properties, Grid, Flexbox), JavaScript (ES6+) |
| Data visualization | D3.js v7 (SVG) |
| Data pipeline | Python 3 ETL with openpyxl (Excel → JSON) |
| Architecture | Static single-page application with a client-side reactive store, no backend |

## Publish with GitHub Pages

1. Create a **public** repository on GitHub (for example `pipeline-activity-dashboard`).
2. Upload everything in this folder to it (on github.com: **Add file › Upload files**, drag the folder contents in, **Commit changes**).
3. In the repository: **Settings › Pages › Build and deployment › Source: Deploy from a branch**, Branch: `main`, folder `/ (root)`, **Save**.
4. After a minute the site is live at `https://<your-username>.github.io/<repository-name>/`.

Each tab has its own link: add `#report`, `#zoho`, `#dead` or `#active` to the address.

## Weekly update

1. Run the ETL on the new workbook (below). It rewrites `data/pipeline-data.generated.js`.
2. Upload that one file to `data/` in the repository (or commit and push it). The site updates within a minute.

## Getting started

```bash
# 1. Generate the data module from the weekly workbook
pip install -r requirements.txt
python scripts/etl_pipeline.py "Pipeline_Activity_Report.xlsx" data

# 2. Run locally (or simply open index.html in a browser)
npm start
```

In VS Code, install the recommended extensions when prompted, then right-click `index.html` → **Open with Live Server**.

## Project structure

```
pipeline-activity-dashboard/
├── index.html                        # Application shell and markup
├── src/
│   ├── core/store.js                 # Reactive store: datasets, filter state, URL sync, render scheduling
│   ├── services/metrics.service.js   # Business logic and metric aggregation
│   ├── controllers/filters.controller.js  # Date-range presets, pickers, search inputs
│   ├── controllers/tabs.controller.js     # Sheet tabs, Hide Zoho Deals, print layout
│   ├── components/
│   │   ├── kpi-cards.js              # KPI value bindings
│   │   ├── bar-lists.js              # Funnel and breakdown components
│   │   ├── charts.js                 # D3 time-series and stacked bar charts
│   │   └── tables.js                 # Data tables with search and drill-down
│   ├── utils/formatters.js           # Formatting, tooltips, shared UI helpers
│   └── styles/
│       ├── tokens.css                # Design tokens (light and dark themes)
│       └── main.css                  # Layout and component styles
├── scripts/etl_pipeline.py           # Extract–transform–load from Excel
├── data/pipeline-data.generated.js   # Generated data module (published with the site)
└── vendor/d3/d3.v7.min.js            # Third-party library (D3.js, ISC license)
```

## Metric definitions

- **Weekly metrics:** from the Pipeline Summary sheet. A week is included when its week-ending date falls in the selected range.
- **Pass rate:** passed ÷ screened.
- **Period-over-period change:** the selected weeks against the same number of weeks immediately before.
- **Zoho activity:** Zoho Deals rows counted by current-status date. A row with no previous status is a new deal.
- **Dead-deal reason groups:** keyword classification of each recorded reason.

## Data handling

The published site and `data/pipeline-data.generated.js` include deal names, brokers, asking prices and notes, visible to anyone with the link, along with every earlier version in the repository history. Source workbooks (`*.xlsx`) are excluded by `.gitignore`.
