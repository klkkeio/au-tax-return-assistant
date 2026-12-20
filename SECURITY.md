# Security & Privacy Policy

## Supported Versions

| Version | Supported |
| ------- | --------- |
| 1.0.x   | Yes       |

## Honest Privacy Model: Local CLI vs Cloud AI

Tax documents contain highly sensitive Personal Identifiable Information (TFN, DOB, address, bank details, income statements, health insurance policy numbers). `au-tax-return-assistant` makes a clear distinction between its two layers:

1. **Local CLI Helpers (`bin/cli.js`, `src/*.js`) — 100% Offline:**
   - Run strictly locally on Node.js built-ins with **zero runtime dependencies**, **zero network calls**, and **zero shell command execution**.
   - `src/inventory.js` skips symlinks and caps directory recursion depth (`MAX_WALK_DEPTH = 12`).
   - `src/eml.js` enforces regular-file checks and a 25 MB input size cap (`MAX_EML_BYTES`).
   - `bin/cli.js pii-check` and `bin/cli.js redact` detect and redact Australian TFNs (official ATO modulus-11 checksum), labelled BSBs, Bank Account numbers, and Medicare numbers locally.
2. **AI Agent Context (Cloud LLM) — User-Controlled Privacy Boundary:**
   - When you attach PDFs or point a cloud-hosted AI assistant (Antigravity, Claude, ChatGPT, Copilot) at your tax folder, file contents read by the assistant are sent to your chosen AI provider.
   - **Recommended Protections:**
     - Turn **off** chat-history model training / data sharing in your AI provider's settings, or run a local model for sensitive documents.
     - Redact **TFN, DOB, address, Medicare number, and full BSB/Account numbers** before sharing PDFs — none of these identifiers are needed to audit tax calculations, dividends, CGT, or deductions.
     - Follow the skill's **Zero-PII Output Rule**: generated summaries and emails must never transcribe TFNs, full bank account numbers, DOBs, or street addresses.
3. **Never Auto-Lodges or Handles Credentials:**
   - This skill never requests, stores, or transmits myGov/myID passwords or ATO credentials.
   - `.gitignore` blocks `.pdf`, `.xlsx`, `.xls`, `.csv`, `.eml`, `tax-data/`, and `private/` to prevent accidental commits of personal tax records.
4. **Automated Hygiene Checks:**
   - `tests/security.test.js` guards against leaked workstation paths, API tokens, real TFN patterns, and unsafe `eval` usage across the repository.

## Reporting a Vulnerability

If you discover a security or privacy issue, please open a private GitHub Security Advisory at:
https://github.com/klkkeio/au-tax-return-assistant/security/advisories/new
