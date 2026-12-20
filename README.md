# AU Tax Return Assistant (`au-tax-return-assistant`)

A shareable, privacy-first AI Agent Skill & Plugin (with zero-dependency Node.js CLI helpers) for **Australian Individual Tax Returns (ATO)** — designed for families and individuals who want to:

1. **Review Mode (`review`)**: Audit a Tax Agent's Draft or Final tax return PDF against your supporting documents before signing — catching duplicate dividends, omitted overseas shares/dividends, CGT calculation errors, missed investment property insurance, WFH timesheet sum mismatches, and missing 5-year receipts.
2. **Prep Mode (`prep`)**: Organise a raw financial-year folder into an **ATO Label-by-Label Working Paper** for faster **myTax** DIY lodgment or a cleaner handover to your Registered Tax Agent.

> [!IMPORTANT]
> **Disclaimer:** `au-tax-return-assistant` is an educational and reconciliation assistant, **not** a Registered Tax Agent (TPB). It never logs into myGov/myTax or auto-lodges returns. You (or your Registered Tax Agent) remain responsible for confirming eligibility and signing all ATO declarations.

---

## Key Features

- **Live ATO Rule Verification**: Never relies on stale hardcoded rates — instructs the AI agent to verify the target financial year's official tax brackets, WFH fixed rate, PHI Rebate tiers, and MLS thresholds directly on `ato.gov.au`.
- **12-Point ATO High-Frequency Pitfall Checklist**:
  - Duplicate dividends (Broker FY Summary vs ATO Pre-fill / ETF AMMA Statements & July-paid prior-FY distributions)
  - Omitted US/foreign share trades, foreign dividends, foreign interest & Foreign Income Tax Offset (Item 18 / 20E / 20O)
  - CGT cost base, parcel verification, ATO loss-offset order & prior-year carried-forward loss continuity (`18V`)
  - Independent WFH CSV timesheet re-summation & fixed-rate bundling checks (`D5`)
  - Foreign-currency self-education/subscription invoice decoding (`.eml`) & AUD bank statement reconciliation (`D4`/`D5`)
  - Private Health Insurance Tax Statement verification (`Code A/B/C/D`, 50/50 spouse share, Tier clawback & MLS exemption)
  - Investment property reconciliation (missed Landlord Insurance `Label K`, Loan Borrowing Expenses `Label F`, Settlement adjustments, BMT/QS 50% depreciation splits, rented weeks)
  - Tax agent fee timing (`D10` year incurred/paid), dependent children count (`IT8`/`M1`), bank interest completeness (`Item 10`), and 5-year ATO substantiation checklist
- **Zero-Dependency Local CLI Helpers (`bin/cli.js`)**: Works out-of-the-box on Windows, macOS, and Linux with Node.js >= 20 (`npm install` not even required!).
- **Multi-Lingual Ready**: Explains findings in your preferred language (`en-AU`, `zh-HK`, `zh-TW`, `zh-CN`) while drafting polite, copy-ready Australian English emails for your Tax Agent.

---

## Quick Start for Family & Friends

### 1. Clone the Repository

```bash
git clone https://github.com/klkkeio/au-tax-return-assistant.git
```

### 2. Install as an AI Agent Skill / Plugin

- **Google Antigravity**: Add the cloned folder as a plugin in `~/.gemini/config/plugins.json`, or copy `skills/au-tax-return-assistant` into `~/.gemini/config/skills/au-tax-return-assistant`.
- **Claude Code**: Copy or symlink `skills/au-tax-return-assistant` into `~/.claude/skills/au-tax-return-assistant`.
- **GitHub Copilot / VS Code**: Copy or symlink `skills/au-tax-return-assistant` into `~/.copilot/skills/au-tax-return-assistant`.
- **Kiro / Cursor / Codex**: Copy or symlink `skills/au-tax-return-assistant` into `~/.kiro/skills/`, `.agents/skills/`, or `~/.codex/skills/`.
- **`agents-treasure` Users**: Already registered in `sources.json` — run `.\scripts\install-agents.ps1 -UpdateSources`.

### 3. Example Prompts

- **Audit a Tax Agent's Draft (Review Mode):**
  > `/au-tax-return-assistant Review my FY2025-26 draft tax return PDF against all files in C:\TaxReturn\2026. Flag any errors, missed deductions, or missing 5-year receipts, and draft an email to my accountant.`
- **Check an Updated Final Return:**
  > `/au-tax-return-assistant Check my updated Final tax return PDF against the previous draft, confirm all fixes were applied, and update the review summary Markdown file.`
- **Prepare for myTax DIY or Accountant Handover (Prep Mode):**
  > `/au-tax-return-assistant Prep Mode: scan C:\TaxReturn\2026 and create an ATO label-by-label myTax working paper plus a list of missing documents.`

---

## Standalone CLI Helpers

Requires **Node.js 20+** (zero npm dependencies):

```bash
# 1. Scan a tax-year folder and categorise supporting documents
node bin/cli.js inventory "/path/to/Tax Return/2026"

# 2. Independently sum daily WFH hours from a CSV and detect header sum mismatches
node bin/cli.js wfh "/path/to/Timesheet-2026.csv" --rate 0.70

# 3. Decode .eml email receipts/invoices (quoted-printable & base64 UTF-8)
node bin/cli.js eml "/path/to/Tax Return/2026/education"

# 4. Verify ATO CGT offsetting order (18H / 18A / 18V)
node bin/cli.js cgt --prior-loss 6190 --current-gains 89 --current-losses 1212

# 5. Verify Private Health Insurance rebate clawback / offset
node bin/cli.js phi --premium 2344 --received 575 --rate 0.082
```

Add `--json` to any command for structured JSON output.

---

## Development & Testing

```bash
npm run lint
npm test
```

## License

MIT — see [LICENSE](./LICENSE).
