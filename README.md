# LedgerLite

**A private, local-first cash-flow dashboard for small businesses.** A dependency-free HTML, CSS and JavaScript portfolio project built with AI-assisted development.

Track money in, money out, and the categories that matter. This project is a lightweight demonstration of CRUD interactions, data filtering and validation, accessible interface patterns, responsive design, and safe CSV export.

## Run locally

1. Download or clone the repository.
2. Open `index.html` in a modern browser (no install, account or build step).
3. Explore the six fictional examples, then choose **Clear demo records** to start with your own data. Editing a demo entry converts it into your own record, which remains when you clear the remaining samples.

You can also serve the project with a local static server:

```sh
python3 -m http.server 8000
# Open http://localhost:8000
```

## Features

- Add, edit and delete income/expense records, with input validation and deletion confirmation.
- View income, expenses, net cash flow and count for the current filters.
- Filter by month, transaction type, description or category.
- Compare expense categories with responsive proportional bars.
- Download the current view as CSV; textual fields with formula-like prefixes are escaped.
- Save records locally with browser storage.
- Choose light, dark or system appearance.
- Keyboard-accessible dialog, named controls, reduced-motion support and a semantic table.

## Workings

- `index.html`: semantic interface.
- `styles.css`: responsive visual layout and theme.
- `ledger.js`: pure validation, filtering, summary and CSV functions.
- `app.js`: UI and localStorage integration.
- `ledger.test.cjs`: pure-function tests.
- `app.integration.test.cjs`: application entry-point and interaction tests using a lightweight DOM harness.

Currency calculations use **integer cents** for USD amounts, avoiding common decimal floating-point mistakes. Data is stored in your browser, not transmitted to a server.

## Tests

Node.js 18+ is needed only for the tests:

```sh
node --test ledger.test.cjs app.integration.test.cjs
```

The integration suite loads the scripts referenced by the real HTML and exercises event handlers, CRUD, filtering, saved records and theme changes using a simulated DOM. It is not a browser visual, native dialog focus or download test.

## Boundaries

- This is a local-first demonstration project, not a financial, tax or accounting system. It does not distinguish cash basis from accrual accounting, calculate taxes, manage bank accounts, or provide financial advice.
- Currency is USD only and a workspace is capped at 5,000 entries.
- Data is stored per browser/origin and may disappear on clearing site data or private browsing. No remote backup, multi-user sync, authentication or encryption is provided. Export regularly and never enter sensitive personal or financial data into this demo.
- All preloaded records are fictional; there are no actual client or business transactions.

