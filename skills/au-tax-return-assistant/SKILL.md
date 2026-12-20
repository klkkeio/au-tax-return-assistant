---
name: au-tax-return-assistant
description: Dual-mode Australian Individual Tax Return (ATO) assistant for pre-lodgment preparation (Prep Mode / myTax working paper) and tax agent draft auditing (Review Mode). Verifies current-FY ATO rules live on ato.gov.au, enforces strict TFN/PII redaction and mixed-use apportionment gates, runs a 12-point cross-reconciliation checklist (duplicate ETF/AMMA dividends, omitted US/foreign shares & FITO, CGT parcel & carry-forward loss math, WFH CSV re-summation, self-education FX reconciliation, Private Health Insurance Code A/B/C/D & Tier clawback, investment property insurance/borrowing/depreciation splits, D10 timing, IT8/M1 dependents, 5-year substantiation), and generates review summaries plus copy-ready English tax-agent emails.
---

# AU Tax Return Assistant Skill

Audit Australian Individual Tax Return packages (Draft or Final) against supporting documents, or prepare a clean ATO label-by-label working paper for myTax DIY lodgment or tax agent handover.

> [!IMPORTANT]
> **Scope, Liability & Privacy Boundary:** Read `DISCLAIMER.md` and `SECURITY.md`. This skill is an **educational and reconciliation assistant**, NOT a Registered Tax Agent (TPB). It **never** logs into myGov/myTax or auto-lodges returns. Taxpayers remain legally responsible for verifying all claims and signing ATO declarations.

---

## 1. Operating Modes & First-Time Onboarding

### Step 0: First-Time User Quick-Start (Skip if Files/Folder Already Provided)
If the user asks how to get started or hasn't provided files/a folder yet, guide them briefly:
1. Create a local folder for the financial year (e.g. `Tax Return/2026/`) with optional subfolders (`education/`, `investmentproperty/`).
2. Drop in ATO Income Statements, Private Health Insurance Tax Statement, Broker FY Summary / AMMA Statements, WFH Timesheet CSV, receipts/invoices, and (in Review Mode) the Tax Agent's Draft/Final Tax Return PDF.
3. **Privacy Tip (UNSW / ATO Best Practice):** Before sharing documents with a cloud AI assistant, check your AI provider's privacy settings (opt out of model training) and consider redacting your **TFN, DOB, street address, Medicare number, and full BSB/Account number** — none of those are needed to verify tax math, dividends, CGT, or deductions.
4. Ask which mode they want (`review` or `prep`), the target financial year, and their occupation/investor profile (e.g. Employee, Tech/IT, Property Investor, Share/ETF Investor).

### Operating Modes

| Mode | Trigger / Default Condition | Primary Goal | Key Outputs |
| :--- | :--- | :--- | :--- |
| **Mode A — `review` (Audit & Reconciliation)** *(Default when a Draft/Final Tax Return PDF is provided)* | User supplies a Draft/Final Tax Return PDF + supporting folder (or asks to check/audit/compare versions) | Catch accountant/self-prep errors, duplicate income, omitted foreign trades/dividends, missed deductions, and missing 5-year receipts before signing | 1. Prioritised Audit Findings (Must-Fix Errors, Missed Deductions, Compliance Warnings, Verified Items)<br>2. Source Register (`S001`…) & Version Comparison Table (`v1` -> `v2` -> `Final`)<br>3. Missing 5-Year Substantiation Checklist<br>4. Copy-ready English query email for the Tax Agent<br>5. On-demand Markdown summary saved to the tax-year folder |
| **Mode B — `prep` (Tax Prep & myTax Working Paper)** | User explicitly asks for `prep` mode, myTax worksheet, or supplies a supporting folder with **no** Draft Tax Return yet | Organise raw FY receipts/statements into an ATO Item-by-Item working paper for myTax DIY entry or clean tax agent handover | 1. Categorised Source Register (`S001`…) & Duplicate Check<br>2. Persona-Based Deduction Discovery & Apportionment Summary<br>3. ATO Label-by-Label Working Paper (`Item 1`–`24`, `D1`–`D10`, `M1`/`M2`, `PHI`, `IT8`)<br>4. Missing Document Checklist before lodgment/handover |

**Language Matching:** Respond in the user's preferred language (`en-AU`, `zh-HK`, `zh-TW`, `zh-CN`), while keeping ATO item names/labels in standard Australian English and drafting Tax Agent query emails in clear, polite Australian English.

---

## 2. Non-Negotiable Guardrails & Pre-Flight Rules

1. **Zero-PII Output Rule (Strict):**
   - **Never transcribe a Tax File Number (TFN)** into any chat reply, Markdown summary, working paper, or email. If a document shows a TFN, write `TFN on file — not transcribed`.
   - Never transcribe full BSB/Account numbers, Medicare numbers, dates of birth, or residential street addresses into summaries — mask as `Account ending ****1234` / `[REDACTED]` if referencing EFT confirmation.
   - After saving any Markdown summary, run `node bin/cli.js pii-check "<summary.md>"` to verify zero sensitive IDs leaked into the output.
2. **Never Hardcode Financial-Year ATO Rates:**
   Before verifying or calculating numbers for a target financial year (e.g. `2024–25`, `2025–26`, `2026–27`), **always verify current official ATO rules** via web search on `ato.gov.au`:
   - Resident individual income tax brackets & Medicare Levy (2%)
   - Working From Home (WFH) fixed rate (cents per hour) and record-keeping rules
   - Private Health Insurance (PHI) Rebate income thresholds (Base, Tier 1, Tier 2, Tier 3, plus dependent child threshold increments) & Medicare Levy Surcharge (MLS) thresholds
   - Superannuation concessional contributions cap & carry-forward rules (if relevant)
   - Current-year ATO published compliance focus areas (e.g. rental interest apportionment, WFH logs, crypto/foreign shares)
3. **Never Assume Mixed-Use Apportionment Percentages:**
   For mixed personal/work or mixed-purpose items (monitors/devices, home internet/phone, vehicles, self-education with travel, mixed-purpose investment loans, rental properties with private-use periods), **never assume 100% or invent a default percentage**. Check whether the user already provided a percentage; for any unresolved items, ask in **one consolidated question** for the work-use % and substantiation basis (`4-week diary`, `12-week logbook`, `estimate — no record`), or leave blank and flag for the Tax Agent.
4. **Never Decide Contested Deductibility:**
   Flag grey areas (e.g. repairs vs capital improvements, self-education for a *new* role vs current role, personal-use assets) as explicit questions for a Registered Tax Agent rather than asserting deductibility.
5. **Use the Bundled Zero-Dependency CLI Helpers (`bin/cli.js`):**
   - **Folder Inventory & Source Register:** `node bin/cli.js inventory "<tax-year-folder>"`
   - **WFH Timesheet Independent Sum:** `node bin/cli.js wfh "<timesheet.csv>" --rate <verified-rate>`
   - **Email Invoice Decoder (`.eml`):** `node bin/cli.js eml "<file-or-folder>"`
   - **CGT Offset & Carry-Forward Math:** `node bin/cli.js cgt --prior-loss <n> --current-gains <n> --current-losses <n> [--discount-gains <n>]`
   - **PHI Rebate Check:** `node bin/cli.js phi --premium <n> --received <n> --rate <decimal>`
   - **PII / TFN Leak Check:** `node bin/cli.js pii-check "<summary.md>"`
   - **Local Text Redaction:** `node bin/cli.js redact "<input.txt>" --out "<redacted.txt>"`

---

## 3. Step-by-Step Workflow

### Step 1: Ingest, Source Register & Duplicate Check
1. Run `node bin/cli.js inventory "<folder>"` to generate traceable Source IDs (`S001`, `S002`…), categorise every file, and detect potential duplicate files.
2. Read the Draft/Final Tax Return PDF (in Review Mode) and all relevant supporting documents (Income Statements, PHI Tax Statements, Broker FY Summaries, AMMA Statements, Bank Interest/Card Statements, Rental Property Statements, Settlement Statements, BMT/QS Depreciation Schedules, WFH CSVs, `.eml` invoices).
3. Run `node bin/cli.js wfh` on any WFH CSV to independently re-sum daily rows and catch header-vs-row discrepancies.
4. Run `node bin/cli.js eml` on any `.eml` receipts to decode `quoted-printable` / `base64` UTF-8 invoices.
5. Flag any out-of-FY dates (outside `1 July – 30 June` of the target FY) or duplicate receipts (same issuer + date + amount + invoice #).

### Step 2: Live ATO Rate Verification
Verify the target financial year's official `ato.gov.au` parameters (WFH cents/hr, tax brackets, PHI/MLS family & single thresholds, D10 timing rules, ATO focus areas) via web search.

### Step 3: Persona-Based Deduction Discovery & Apportionment Gate *(Prep Mode, or Review Mode Missed-Deduction Check)*
Match the taxpayer's profile and surface commonly forgotten items in **one compact set of questions** (never asserting deductibility — only surfacing records to check):
- **All Employees:** Union/professional association fees, income protection insurance (outside super), DGR charity donations, prior-year tax agent fees (`D10`), personal super contributions (with fund *Notice of Intent* acknowledgment), work licences/certifications, equipment `<= $300` vs `> $300`.
- **IT / Tech / Engineering:** Technical software/AI subscriptions (e.g. IDE/Copilot/cloud labs), professional memberships, self-education tied to current role, home-office monitors/ergonomic gear (check work-use % apportionment).
- **Share / ETF Investors:** Dividend Reinvestment Plan (DRP) notices (still taxable income!), official ETF AMMA/AMIT annual statements, buy & sell contract notes for disposals, margin/investment loan interest, foreign withholding tax (`FITO`).
- **Property Investors:** Annual Property Manager summary, bank mortgage annual interest certificate (flag redrawn/mixed loans for apportionment), Landlord/Building Insurance, Strata/Body Corporate, Council & Water rates, BMT/QS depreciation schedule, loan borrowing costs (spread over 5 years), repairs vs capital improvements.

### Step 4: Execute the 12-Point ATO High-Frequency Reconciliation Checklist

Audit every applicable area below (skip inapplicable sections cleanly):

1. **Personal Details, Dependents & Spouse Alignment (`IT8`, `M1`, Spouse Section, EFT):**
   - Check occupation, residency, EFT bank confirmation (masking account numbers in outputs), and contact details (flag if tax agent phone/email replaced taxpayer's personal contact).
   - Verify **dependent children count (`IT8` and `M1`)** — missing dependents (`0` instead of actual count) can distort PHI/MLS family thresholds.
   - Confirm spouse taxable income matches their Income Statement / Notice of Assessment.
2. **Salary, PAYG & Bank Interest Completeness (`Item 1`, `Item 10`):**
   - Cross-check gross salary and PAYG withheld against ATO Income Statements.
   - Check `Item 10` (Gross Interest): if only broker Cash Plus interest appears while major everyday/savings banks are absent, flag to verify whether main bank interest was `$0` or omitted.
3. **Duplicate Dividends & ETF / AMMA Attribution (`Item 11` vs `Item 13`):**
   - **High-Frequency Error:** Manual entry of a broker's FY Summary AU Dividends total into `Item 11` duplicates ETF distributions already pre-filled in `Item 13` (AMMA Statements) and ASX shares already pre-filled in `Item 11`.
   - Watch for **July-paid distributions** that belonged to the **prior financial year** under AMMA attribution rules.
   - Flag any duplicated Franking Credits (high ATO data-matching trigger).
4. **Foreign Source Income, US Dividends, Foreign Interest & FITO (`Item 20E`, `Item 20O`, `Item 10`):**
   - Inspect multi-market broker summaries (Moomoo, IBKR, Stake, CommSec International, etc.) for **US/overseas dividends**, **foreign withholding tax** (`Item 20O` FITO), and **USD/foreign cash interest**.
   - Verify RBA exchange-rate conversion into AUD.
5. **Capital Gains Tax (CGT) Parcels, Cost Base & Carry-Forward Continuity (`Item 18`, CGT Schedule):**
   - Verify **both domestic (ASX) AND overseas (US/international) disposals** are included (worldwide income rule).
   - Spot-check disposals against trade ledgers: `Cost Base = Buy + Buy Brokerage/GST`, `Proceeds = Sell - Sell Brokerage/GST`. Flag phantom cost bases, wrong share counts, or gain/loss sign inversions.
   - Verify ATO offsetting order via `node bin/cli.js cgt`: current-year losses -> prior-year losses -> 50% CGT discount only on remaining eligible (>12 months) gains.
   - Confirm prior-year unapplied net capital loss matches last FY's final `Item 18V`.
6. **Working From Home (`Item D5`) & Work Equipment:**
   - Compare claimed WFH hours against the **independent CSV row sum** (`bin/cli.js wfh`) and verified FY fixed rate.
   - Flag placeholder low hours or bundled double-claims (phone/internet/electricity cannot be claimed separately under the fixed-rate method).
   - Check work assets (`<= $300` immediate deduction vs `> $300` depreciation) and confirm mixed-use apportionment % with the user.
   - Remind taxpayer to archive **at least 1 utility/internet/phone bill** for the FY alongside the full-year hours log.
7. **Self-Education & Work-Related Subscriptions (`Item D4`, `Item D5`):**
   - Decode `.eml` / PDF receipts (`bin/cli.js eml`) and confirm nexus to current employment (flag ambiguous career-change courses for the Tax Agent).
   - For **foreign-currency invoices**, reconcile against **actual AUD credit card / bank statement debits**.
8. **Cost of Managing Tax Affairs Timing (`Item D10`):**
   - Under ITAA 1997 s25-5, tax agent fees are deductible in the FY they are **incurred/paid** (flag engagement letter / invoice date mismatches).
   - Check Quantity Surveyor (QS) report fee placement (`D10` vs Rental Sundry) and note impact on Net Rental Loss / ATI tests.
9. **Private Health Insurance (`PHI`) & Medicare Levy Surcharge (`M2`):**
   - Cross-check Insurer ID, 2-period split (`1 Jul–31 Mar` vs `1 Apr–30 Jun`), premiums, rebate received, Benefit Codes, and 365-day hospital cover days against the PHI Tax Statement.
   - Verify **Tax Claim Code** (`A`/`B`/`C`/`D`) and 50/50 spouse share vs full policy.
   - Verify any `Excess PHI entitlement` clawback via `node bin/cli.js phi` and note MLS savings.
10. **Investment Property Schedule (`Item 21` Rent) — *When Applicable*:**
    - Reconcile gross rent and management fees against Property Manager Annual Summary / statements.
    - Check commonly missed deductions: **Landlord/Building Insurance (`Label K`)**, **Loan Borrowing Expenses (`Label F`, 5-year spread)**, **Strata/Common Driveway Insurance (`Label E`)** + Settlement Statement pro-rata adjustments, **Council/Water Rates (`H`/`R`)**, **BMT/QS Depreciation (`I`/`P`)** ownership % split.
    - Verify **Acquisition Date** vs **Date First Available for Rent** and **Rented Weeks**.
    - Confirm capital purchase costs (stamp duty, conveyancing, pre-purchase building/pest inspections) are excluded from immediate deductions and recorded for future CGT cost base.
11. **Mathematical & Tax Estimate Reconciliation:**
    - Independently verify taxable income, verified FY tax brackets, Medicare Levy (2%), MLS, Franking Credits, FITO, PHI adjustment, PAYG withheld, and final Refund/Payable.
    - Estimate approximate `$` tax impact of each recommended fix (clearly labelled as an estimate for verification by a Registered Tax Agent).
12. **5-Year ATO Record-Keeping & Missing Documents Audit:**
    - List every missing supporting document to collect and retain for 5 years.

### Step 5: Deliver Structured Output & Run PII Check
- **In `review` mode:** Headline verdict ("Do NOT sign yet" vs "Ready to sign"), Must-Fix Errors & Missed Deductions (citing Source IDs `S001`…), Verified Items table, Version Evolution table, Missing 5-Year Substantiation Checklist, and a **copy-ready English email** to the Tax Agent inside a fenced `markdown` block.
- **In `prep` mode:** Categorised Source Register (`S001`…), Apportionment Summary (user-confirmed % + basis), ATO Label-by-Label Working Paper (`templates/prep-worksheet.template.md`), and Pre-Lodgment Checklist.
- **Final Privacy Verification:** Whenever saving a Markdown summary file, run `node bin/cli.js pii-check "<saved-file.md>"` and fix any flagged PII before finishing.
