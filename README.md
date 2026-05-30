# GR Income & Mortgage Calculator

A single-page calculator for planning personal finances under the Greek tax system. No build step — open `index.html` directly in a browser.

## Sections

### Income & Tax
Calculates Greek income tax (2026 brackets) for employees and self-employed, including ΕΦΚΑ contributions, the tax reduction (μείωση φόρου), and the effect of dependents and the Art. 5A tax-residence-transfer exemption. Outputs net annual and net monthly take-home pay.

### Saving for Down Payment
Tracks progress toward a savings target. Enter how much you have saved, the target amount, and a monthly savings rate (set manually or as a percentage of take-home pay). Shows months to target and the projected date.

### Mortgage
Models a loan with an optional fixed-rate period followed by a variable-rate band. Computes monthly payments and total interest for both the fixed period and the variable range (best/worst case). Includes an amortisation chart and syncs the loan amount and rate scenario to the Overpayment and Emergency Fund sections.

### Mortgage Overpayment
Shows the effect of making extra payments — either annual lump sums or an increased monthly payment for a given number of months per year. Outputs reduced term, interest saved, and a comparison chart against the baseline.

### Emergency Fund
Calculates the target emergency fund given monthly housing costs (synced from Mortgage and Overpayment) plus other expenses, for a chosen number of months of coverage. Tracks current savings and projects when the fund will be fully funded.

## Features

**Scenario presets** — each section has a name field and a Pin button. Pinned presets appear as pills below the title; click any pill to restore those values instantly. The Mortgage section has separate preset rows for loan parameters (price, down payment, term) and rate scenarios (fixed/variable rates).

**Copy CSV** — each results box has a "Copy CSV" button that copies two rows to the clipboard (header row + values), ready to paste into a spreadsheet. All values are raw numbers with no currency formatting.

**Field persistence** — all input values are saved to `localStorage` automatically and restored on next load.

**14-salary support** — when income is entered on a 14-salary basis (standard Greek practice), each section can optionally calculate budget figures using only the 12 regular payments.

**Section toggles** — Mortgage, Down Payment, Overpayment, and Emergency Fund can each be individually disabled; disabled sections stop computing and clear their results.

## Tech

Plain HTML, CSS, and JavaScript — no frameworks, no build tooling. [Chart.js](https://www.chartjs.org/) (loaded from CDN) is the only dependency, used for the amortisation charts.

## Usage

```
open index.html
```

Or serve locally with any static file server:

```
python3 -m http.server
npx serve .
```
