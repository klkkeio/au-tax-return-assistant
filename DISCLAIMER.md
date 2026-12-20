# Disclaimer

**Please read this before using `au-tax-return-assistant` or relying on any output it produces.**

## 1. Not Tax, Financial, or Legal Advice
This skill, repository, CLI tooling, and any generated summaries, working papers, flags, or draft emails are provided for **document organisation, mathematical cross-checking, and educational record-keeping assistance only**. Nothing here constitutes tax advice, financial advice, legal advice, or an audit/compliance opinion.

## 2. Not a Registered Tax Agent
In Australia, only a **Registered Tax Agent** registered with the Tax Practitioners Board (TPB) may provide tax agent services for a fee. This tool is **not** a Registered Tax Agent and does **not** lodge returns to the ATO or connect to myGov/myTax.

## 3. Taxpayer Legal Responsibility & AI Limitations
As emphasised by the ATO and Australian tax law:
- **You are solely liable** for the accuracy and completeness of your tax return. Penalties or interest for incorrect claims or omitted income fall on the taxpayer, never on an AI tool.
- Large language models can misread scanned PDFs, confuse foreign tax rules, or miss edge cases. Always verify figures against official ATO guidelines (`ato.gov.au`) and have a **Registered Tax Agent** validate contested deductibility, complex CGT parcels, or investment property treatments before lodging.

## 4. Personal Data & Cloud AI Privacy
- The bundled Node.js CLI helpers (`bin/cli.js`) run **100% locally offline** with zero dependencies.
- However, when you ask a **cloud AI assistant** (Antigravity, Claude, ChatGPT, Copilot, etc.) to read your PDFs or statements, those file contents are transmitted to that AI provider's servers.
- Before uploading tax documents to any cloud AI:
  1. Review your AI provider's privacy terms and **opt out of model training** (or use a local LLM).
  2. **Redact identifiers that are not needed for tax math** — especially your **Tax File Number (TFN)**, Date of Birth, residential address, Medicare number, and full BSB/Bank Account numbers.
  3. Run `node bin/cli.js pii-check <summary.md>` on generated Markdown summaries before sharing or archiving.
