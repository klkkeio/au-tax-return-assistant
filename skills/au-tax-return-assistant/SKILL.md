---
name: au-tax-return-assistant
description: Dual-mode Australian Individual Tax Return (ATO) assistant for pre-lodgment preparation (Prep Mode / myTax working paper) and tax agent draft auditing (Review Mode). Verifies current-FY ATO rules live on ato.gov.au, runs a 12-point cross-reconciliation checklist (duplicate ETF/AMMA dividends, omitted US/foreign shares & FITO, CGT parcel & carry-forward loss math, WFH CSV re-summation, self-education FX reconciliation, Private Health Insurance Code A/B/C/D & Tier clawback, investment property insurance/borrowing/depreciation splits, D10 timing, IT8/M1 dependents, 5-year substantiation), and generates review summaries plus copy-ready English tax-agent emails.
---

# AU Tax Return Assistant Skill

Audit Australian Individual Tax Return packages (Draft or Final) against supporting documents, or prepare a clean ATO label-by-label working paper for myTax DIY lodgment or tax agent handover.

> [!IMPORTANT]
> **Scope & Legal Boundary:** This skill is an **educational and reconciliation assistant**, NOT a Registered Tax Agent (TPB). It **never** logs into myGov/myTax or auto-lodges returns to the ATO. The taxpayer (or their Registered Tax Agent) remains solely responsible for reviewing figures, confirming eligibility, and signing declarations.

---

## 1. Operating Modes (Auto-Selected or Explicit)

| Mode | Trigger / Default Condition | Primary Goal | Key Outputs |
| :--- | :--- | :--- | :--- |
| **Mode A — `review` (Audit & Reconciliation)** *(Default when a Draft/Final Tax Return PDF is provided)* | User supplies a Draft/Final Tax Return PDF + supporting folder (or asks to check/audit/compare versions) | Catch accountant/self-prep errors, duplicate income, omitted foreign trades/dividends, missed deductions, and missing 5-year receipts before signing | 1. Prioritised Audit Findings (Must-Fix Errors, Missed Deductions, Compliance Warnings, Verified Items)<br>2. Version Comparison Table (`v1` -> `v2` -> `Final`)<br>3. Missing 5-Year Substantiation Checklist<br>4. Copy-ready English query email for the Tax Agent<br>5. On-demand Markdown summary saved to the tax-year folder |
| **Mode B — `prep` (Tax Prep & myTax Working Paper)** | User explicitly asks for `prep` mode, myTax worksheet, or supplies a supporting folder with **no** Draft Tax Return yet | Organise raw FY receipts/statements into an ATO Item-by-Item working paper for myTax DIY entry or clean tax agent handover | 1. Categorised Document Inventory<br>2. ATO Label-by-Label Working Paper (`Item 1`–`24`, `D1`–`D10`, `M1`/`M2`, `PHI`, `IT8`)<br>3. Missing Document Checklist before lodgment/handover |

**Language Matching:** Respond in the user's preferred language (`en-AU`, `zh-HK`, `zh-TW`, `zh-CN`), while keeping ATO item names/labels in standard Australian English and drafting Tax Agent query emails in clear, polite Australian English.

---

## 2. Mandatory Pre-Flight Rules

1. **Never Hardcode Financial-Year ATO Rates:**
   Before verifying or calculating numbers for a target financial year (e.g. `2024–25`, `2025–26`, `2026–27`), **always verify current official ATO rules** via web search on `ato.gov.au`:
   - Resident individual income tax brackets & Medicare Levy (2%)
   - Working From Home (WFH) fixed rate (cents per hour) and record-keeping rules
   - Private Health Insurance (PHI) Rebate income thresholds (Base, Tier 1, Tier 2, Tier 3, plus dependent child threshold increments) & Medicare Levy Surcharge (MLS) thresholds
   - Superannuation concessional contributions cap & carry-forward rules (if relevant)
2. **Use the Bundled Zero-Dependency CLI Helpers (`bin/cli.js`):**
   Run the local Node.js helper scripts instead of eyeballing CSV totals or writing ad-hoc decoding commands:
   - **Folder Inventory:** `node bin/cli.js inventory "<tax-year-folder>"`
   - **WFH Timesheet Independent Sum:** `node bin/cli.js wfh "<timesheet.csv>" --rate <verified-rate>`
   - **Email Invoice Decoder (`.eml`):** `node bin/cli.js eml "<file-or-folder>"`
   - **CGT Offset & Carry-Forward Math:** `node bin/cli.js cgt --prior-loss <n> --current-gains <n> --current-losses <n> [--discount-gains <n>]`
3. **Strict Privacy Hygiene:**
   - Process all user tax files **locally only**.
   - Never copy TFN, full bank account numbers, or personal documents into any git repository, skill file, or shared template.
   - Save generated Markdown summaries only inside the user's own tax-year folder (or where explicitly requested).

---

## 3. Step-by-Step Workflow

### Step 1: Ingest & Inventory
1. Run `node bin/cli.js inventory "<folder>"` to map every file in the user's tax-year directory (and subdirectories such as `education/`, `investmentproperty/`, `broker/`, etc.).
2. Read the Draft/Final Tax Return PDF (in Review Mode) and all relevant supporting documents (Income Statements, PHI Tax Statements, Broker FY Summaries, AMMA Statements, Bank Interest/Card Statements, Rental Property Statements, Settlement Statements, BMT/QS Depreciation Schedules, WFH CSVs, `.eml` invoices).
3. For any WFH CSV, run `node bin/cli.js wfh` to independently re-sum every daily row and detect header-vs-row discrepancies.
4. For any `.eml` receipts, run `node bin/cli.js eml` to decode `quoted-printable` / `base64` UTF-8 text and extract invoice dates, vendors, and amounts.

### Step 2: Live ATO Rate Verification
Verify the target financial year's official `ato.gov.au` parameters (WFH cents/hr, tax brackets, PHI/MLS family & single thresholds, D10 timing rules) via web search and note the verified FY in your analysis.

### Step 3: Execute the 12-Point ATO High-Frequency Reconciliation Checklist

Audit every applicable area below (skip inapplicable sections cleanly, e.g. skip Rental Property if the taxpayer owns none):

1. **Personal Details, Dependents & Spouse Alignment (`IT8`, `M1`, Spouse Section, EFT):**
   - Check taxpayer name, occupation, residency, bank EFT details, and contact details (flag if tax agent phone/email replaced taxpayer's personal contact without awareness).
   - Verify **dependent children count (`IT8` and `M1`)** — missing dependents (`0` instead of actual count) can distort PHI/MLS family income thresholds!
   - Confirm spouse taxable income matches their Income Statement / Notice of Assessment (impacts MLS & PHI Rebate Tier).
2. **Salary, PAYG & Bank Interest Completeness (`Item 1`, `Item 10`):**
   - Cross-check gross salary and PAYG withheld against ATO Income Statements.
   - Check `Item 10` (Gross Interest): if only a broker Cash Plus interest appears while major everyday/savings banks are absent, flag to verify whether main bank interest was `$0` or omitted.
3. **Duplicate Dividends & ETF / AMMA Attribution (`Item 11` vs `Item 13`):**
   - **High-Frequency Error:** Accountants sometimes manually enter a broker's FY Summary AU Dividends total into `Item 11` even though ETF distributions are already pre-filled in `Item 13` (Managed Funds / AMMA Statements) and ASX shares are already pre-filled in `Item 11`.
   - Also check for **July-paid distributions** that actually belonged to the **prior financial year** under AMMA attribution rules (broker cash summaries often list them by payment date, causing double-counting across years).
   - Flag any duplicated Franking Credits (high ATO data-matching audit trigger).
4. **Foreign Source Income, US Dividends, Foreign Interest & FITO (`Item 20E`, `Item 20O`, `Item 10`):**
   - Inspect multi-market broker summaries (e.g. Moomoo, IBKR, Stake, CommSec International) for **US/overseas dividends**, **foreign withholding tax** (`Item 20O` Foreign Income Tax Offset), and **USD/foreign cash interest**.
   - Verify RBA exchange-rate conversion into AUD.
5. **Capital Gains Tax (CGT) Parcels, Cost Base & Carry-Forward Continuity (`Item 18`, CGT Schedule):**
   - Check whether **both domestic (ASX) AND overseas (US/international) share disposals** are included (worldwide income rule for Australian tax residents).
   - Spot-check individual disposals against broker trade ledgers: `Cost Base = Buy + Buy Brokerage/GST`, `Proceeds = Sell - Sell Brokerage/GST`. Flag any phantom cost bases, wrong share counts, or gain/loss sign inversions.
   - Verify ATO offsetting order using `node bin/cli.js cgt`: apply **current-year capital losses** first, then **prior-year net capital losses**, and apply the **50% CGT discount** only to remaining eligible (>12 months) gains.
   - Confirm `Prior-year unapplied net capital loss` matches the prior FY's final `Item 18V` carried-forward balance.
   - Note minor CGT Schedule classification quirks (ASX shares `Label K` vs ETFs/unit trusts `Label M` vs Other `Label L`) transparently (clarifying when they have `$0` tax impact).
6. **Working From Home (`Item D5`) & Work Equipment:**
   - Compare claimed WFH hours against the **independent CSV row sum** (`bin/cli.js wfh`) and verify the FY fixed rate.
   - Flag suspiciously low hours (e.g. placeholder `104` hrs for a hybrid/remote worker) or bundled double-claims (phone/internet/electricity cannot be claimed separately under the fixed-rate method).
   - Check work assets: items `<= $300` (e.g. monitors, keyboards, mice) qualify for immediate deduction (apportioned for work-use % if mixed personal/work use); items `> $300` require depreciation.
   - Remind taxpayer to keep **at least 1 utility/internet/phone bill** for the FY alongside the full-year hours log.
7. **Self-Education & Work-Related Subscriptions (`Item D4`, `Item D5`):**
   - Decode `.eml` / PDF receipts (`bin/cli.js eml`) and confirm direct nexus to current employment (maintaining/improving skills for current role).
   - For **foreign-currency invoices** (USD, TWD, EUR, etc.), reconcile against **actual AUD credit card / bank statement debits** (ATO uses actual AUD incurred, including FX conversion).
8. **Cost of Managing Tax Affairs Timing (`Item D10`):**
   - Under ITAA 1997 s25-5, tax agent fees are deductible in the financial year they are **incurred/paid** (not pre-claimed for a return prepared and invoiced in a later FY). Flag engagement letter / invoice date mismatches.
   - Check whether a Quantity Surveyor (QS) tax depreciation report fee for an investment property was placed in `D10` vs Rental Sundry (explain impact on Net Rental Loss / ATI income tests if relevant).
9. **Private Health Insurance (`PHI`) & Medicare Levy Surcharge (`M2`):**
   - Cross-check Insurer ID, Membership Number, 2-period split (`1 Jul–31 Mar` vs `1 Apr–30 Jun`), premiums, rebate received, Benefit Codes, and 365-day hospital cover days against the official PHI Tax Statement.
   - Verify **Tax Claim Code** (`A`/`B`/`C`/`D`) and confirm whether the statement already shows the taxpayer's **50% spouse share** (`Code C`) vs full policy.
   - Verify any `Excess PHI entitlement` clawback mathematically using combined family income + dependent children thresholds, and note MLS savings achieved by holding hospital cover.
10. **Investment Property Schedule (`Item 21` Rent) — *When Applicable*:**
    - Reconcile gross rent and management fees against Property Manager Annual Summary / monthly statements.
    - Check **commonly missed deductions**:
      - **Landlord / Building Insurance (`Label K`)** — frequently omitted when paid directly by owners!
      - **Loan Borrowing Expenses (`Label F`)** — loan establishment, valuation, mortgage registration, LMI (deductible over 5 years or loan term if > `$100`).
      - **Strata / Body Corporate / Common Driveway Insurance (`Label E`)** — including settlement statement pro-rata adjustments.
      - **Council Rates (`Label H`)** & **Water Rates (`Label R`)** — including settlement adjustments.
      - **Repairs & Maintenance (`Label N`)** vs Capital Improvements.
      - **Capital Works (`Label P`) & Capital Allowances (`Label I`)** — verify ownership % split (e.g. 50% / 50%) against BMT / QS Depreciation Schedule.
    - Verify **Acquisition Date** vs **Date First Available for Rent** and **Rented Weeks** count.
    - Confirm capital purchase costs (stamp duty, conveyancing legal fees, pre-purchase building/pest inspections) are **excluded** from immediate rental deductions and recorded for future CGT cost base.
11. **Mathematical & Tax Estimate Reconciliation:**
    - Independently verify `Total Income - Total Deductions = Taxable Income`, resident tax brackets, Medicare Levy (2%), MLS, Franking Credit offset, FITO, PHI rebate adjustment, PAYG withheld, and final **Refund / Payable**.
    - Estimate the **dollar tax impact** of each recommended correction (at the taxpayer's marginal rate + 2% Medicare Levy) so the user immediately sees the value of fixing it.
12. **5-Year ATO Record-Keeping & Missing Documents Audit:**
    - List every missing supporting document the taxpayer should collect and store in their FY folder for 5 years (e.g. ATO Income Statement, AMMA Statements, bank mortgage annual interest certificate, Property Manager Annual Financial Summary, 1× utility bill for WFH, AUD card statements for foreign receipts, broker CGT working paper).

### Step 4: Deliver Structured Output

- **In `review` mode:**
  1. **Headline Verdict:** Clear "Do NOT sign yet" (if material errors/omissions exist) vs "Ready to sign" (if reconciled cleanly).
  2. **Must-Fix Errors & Missed Deductions** (with exact page/label references, supporting file links, and estimated `$` refund impact).
  3. **Verified Items Summary Table** (so the user knows what was checked and confirmed accurate).
  4. **Version Evolution Table** (when reviewing an updated Draft or Final return against a prior version).
  5. **Missing 5-Year Substantiation Checklist**.
  6. **Copy-Ready Email to Tax Agent:** Always output inside a fenced `markdown` code block so the user can copy-paste directly, listing exact attachments to include.
  7. **Save Summary (when requested or after Final review):** Write `<FY>_Tax_Return_Review_Summary.md` into the user's tax-year folder using `templates/review-summary.template.md`.

- **In `prep` mode:**
  1. **Document Inventory & Gaps** (grouped by ATO category).
  2. **ATO Label-by-Label Working Paper** using `templates/prep-worksheet.template.md` (clearly distinguishing *ATO Pre-fill Expected* vs *Manual Entry Required* vs *Substantiation Needed*).
  3. **Action Checklist** for completing myTax or handing over a clean folder to a Tax Agent.

---

## 4. Reference Templates

- Review summary structure: `templates/review-summary.template.md`
- Prep working paper structure: `templates/prep-worksheet.template.md`
