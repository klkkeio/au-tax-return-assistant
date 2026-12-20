'use strict';

const fs = require('node:fs');
const path = require('node:path');

const MAX_SCAN_BYTES = 10 * 1024 * 1024; // 10 MB per text file
const TEXT_EXTENSIONS = new Set(['.md', '.txt', '.csv', '.eml', '.json', '.html', '.htm', '.xml', '.log']);

// Official ATO 9-digit TFN modulus-11 weights
const TFN_WEIGHTS_9 = [1, 4, 3, 7, 5, 8, 6, 9, 10];
// Official ATO 8-digit TFN modulus-11 weights
const TFN_WEIGHTS_8 = [10, 7, 8, 4, 6, 3, 5, 1];

function isValidAustralianTfn(rawDigits) {
  const digits = String(rawDigits).replace(/\D/g, '');
  if (digits.length === 9) {
    let sum = 0;
    for (let i = 0; i < 9; i += 1) sum += Number(digits[i]) * TFN_WEIGHTS_9[i];
    return sum > 0 && sum % 11 === 0;
  }
  if (digits.length === 8) {
    let sum = 0;
    for (let i = 0; i < 8; i += 1) sum += Number(digits[i]) * TFN_WEIGHTS_8[i];
    return sum > 0 && sum % 11 === 0;
  }
  return false;
}

function maskValue(value) {
  const clean = String(value).trim();
  if (clean.length <= 4) return '****';
  return `${'*'.repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
}

/**
 * Scans plain text for Australian personal tax identifiers:
 * - Tax File Numbers (TFN: 8 or 9 digits matching ATO mod-11 checksum, or explicitly labelled TFN)
 * - Australian BSB numbers (labelled BSB or 3-3 digit format near account context)
 * - Bank account numbers (explicitly labelled Account / Acc)
 * - Medicare card numbers (explicitly labelled Medicare)
 */
function scanTextForPii(text) {
  const findings = [];
  const lines = String(text).split(/\r?\n/);

  lines.forEach((line, idx) => {
    const lineNum = idx + 1;

    // 1. Explicitly labelled TFN (even if masked/unusual) or standalone 9-digit TFN passing ATO checksum
    const labelledTfn = /\b(?:TFN|Tax\s*File\s*Number)\b[\s:#-]*([0-9][0-9 -]{6,12}[0-9])/gi;
    let m;
    while ((m = labelledTfn.exec(line)) !== null) {
      findings.push({
        type: 'TFN',
        line: lineNum,
        masked: maskValue(m[1]),
        confidence: isValidAustralianTfn(m[1]) ? 'high' : 'medium',
      });
    }

    const standaloneTfn = /\b(\d{3}[ -]?\d{3}[ -]?\d{3})\b/g;
    while ((m = standaloneTfn.exec(line)) !== null) {
      if (isValidAustralianTfn(m[1])) {
        const alreadyFound = findings.some((f) => f.type === 'TFN' && f.line === lineNum && f.masked === maskValue(m[1]));
        if (!alreadyFound) {
          findings.push({
            type: 'TFN',
            line: lineNum,
            masked: maskValue(m[1]),
            confidence: 'high',
          });
        }
      }
    }

    // 2. BSB numbers
    const bsbRx = /\bBSB\b[\s:#-]*(\d{3}[ -]?\d{3})\b/gi;
    while ((m = bsbRx.exec(line)) !== null) {
      findings.push({
        type: 'BSB',
        line: lineNum,
        masked: maskValue(m[1]),
        confidence: 'high',
      });
    }

    // 3. Labelled bank account numbers
    const accRx = /\b(?:Acc(?:ount)?(?:\s*No\.?|\s*Number)?)\b[\s:#-]*(\d{5,12})\b/gi;
    while ((m = accRx.exec(line)) !== null) {
      findings.push({
        type: 'BANK_ACCOUNT',
        line: lineNum,
        masked: maskValue(m[1]),
        confidence: 'high',
      });
    }

    // 4. Labelled Medicare card number (10 digits, optional IRN)
    const medicareRx = /\bMedicare(?:\s*(?:No\.?|Number|Card))?\b[\s:#-]*(\d{4}[ -]?\d{5}[ -]?\d{1}(?:[ -]?\d)?)\b/gi;
    while ((m = medicareRx.exec(line)) !== null) {
      findings.push({
        type: 'MEDICARE',
        line: lineNum,
        masked: maskValue(m[1]),
        confidence: 'high',
      });
    }
  });

  return findings;
}

/**
 * Redacts Australian TFN, labelled BSB, labelled Bank Account, and labelled Medicare numbers in text.
 */
function redactPiiText(text) {
  let out = String(text);

  out = out.replace(/(\b(?:TFN|Tax\s*File\s*Number)\b[\s:#-]*)([0-9][0-9 -]{6,12}[0-9])/gi, '$1[REDACTED-TFN]');
  out = out.replace(/\b(\d{3}[ -]?\d{3}[ -]?\d{3})\b/g, (full) => (isValidAustralianTfn(full) ? '[REDACTED-TFN]' : full));
  out = out.replace(/(\bBSB\b[\s:#-]*)(\d{3}[ -]?\d{3})\b/gi, '$1[REDACTED-BSB]');
  out = out.replace(/(\b(?:Acc(?:ount)?(?:\s*No\.?|\s*Number)?)\b[\s:#-]*)(\d{5,12})\b/gi, '$1[REDACTED-ACCOUNT]');
  out = out.replace(
    /(\bMedicare(?:\s*(?:No\.?|Number|Card))?\b[\s:#-]*)(\d{4}[ -]?\d{5}[ -]?\d{1}(?:[ -]?\d)?)\b/gi,
    '$1[REDACTED-MEDICARE]'
  );

  return out;
}

function scanPathForPii(targetPath) {
  const resolved = path.resolve(targetPath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Path not found: ${resolved}`);
  }
  const stat = fs.lstatSync(resolved);
  const filesToScan = [];

  if (stat.isFile()) {
    filesToScan.push(resolved);
  } else if (stat.isDirectory()) {
    const stack = [{ dir: resolved, depth: 0 }];
    while (stack.length > 0) {
      const { dir, depth } = stack.pop();
      if (depth > 12) continue;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
        if (entry.isSymbolicLink()) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          stack.push({ dir: full, depth: depth + 1 });
        } else if (entry.isFile() && TEXT_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
          filesToScan.push(full);
        }
      }
    }
    filesToScan.sort();
  }

  const results = [];
  for (const file of filesToScan) {
    const fstat = fs.lstatSync(file);
    if (fstat.size > MAX_SCAN_BYTES) continue;
    const content = fs.readFileSync(file, 'utf8');
    const findings = scanTextForPii(content);
    if (findings.length > 0) {
      results.push({
        file,
        name: path.basename(file),
        findings,
      });
    }
  }

  return {
    target: resolved,
    filesScanned: filesToScan.length,
    filesWithFindings: results.length,
    totalFindings: results.reduce((acc, r) => acc + r.findings.length, 0),
    results,
  };
}

module.exports = {
  isValidAustralianTfn,
  scanTextForPii,
  redactPiiText,
  scanPathForPii,
};
