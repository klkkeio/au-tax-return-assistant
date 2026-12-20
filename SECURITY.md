# Security & Privacy Policy

## Supported Versions

| Version | Supported |
| ------- | --------- |
| 1.0.x   | Yes       |

## Privacy & Local-Only Processing Model

Tax documents contain highly sensitive Personal Identifiable Information (TFN, bank details, income statements, health insurance policy numbers). `au-tax-return-assistant` is designed around strict privacy boundaries:

1. **100% Local Processing**:
   - All bundled CLI helpers (`bin/cli.js` and `src/*.js`) run strictly locally on Node.js built-ins with **zero runtime dependencies** and **zero network requests**.
   - Only public `ato.gov.au` rule lookups are performed by the AI agent when verifying financial-year tax rates and thresholds.
2. **Never Auto-Lodges or Handles Credentials**:
   - This skill never requests, stores, or transmits myGov/myID passwords, ATO credentials, or TFN numbers to third-party services.
   - `.gitignore` explicitly blocks `.pdf`, `.xlsx`, `.xls`, `.csv`, `.eml`, `tax-data/`, and `private/` to prevent accidental commits of personal tax records.
3. **Automated Hygiene Checks**:
   - `tests/security.test.js` guards against leaked workstation paths, tokens, and unsafe `eval()` patterns across the repository.

## Reporting a Vulnerability

If you discover a security or privacy issue, please open a private GitHub Security Advisory at:
https://github.com/klkkeio/au-tax-return-assistant/security/advisories/new
