#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {
  scanTaxFolder,
  parseWfhCsv,
  parseEmlTarget,
  calculateCgt,
  calculatePhiAdjustment,
  scanPathForPii,
  redactPiiText,
} = require('../src');

function printHelp() {
  console.log(`au-tax-return-assistant — Zero-dependency Australian Tax Return CLI helpers

Usage:
  node bin/cli.js inventory <folder> [--json]
      Scan a tax-year folder, assign Source IDs (S001..), categorise supporting
      documents by ATO item, flag duplicate files, and suggest Review vs Prep mode.

  node bin/cli.js wfh <timesheet.csv> [--rate 0.70] [--json]
      Independently sum daily hours in a WFH CSV timesheet, flag any discrepancy
      against header/footer totals, and compute the fixed-rate deduction.
      (Always verify the target FY fixed rate on ato.gov.au.)

  node bin/cli.js eml <file-or-folder> [--json]
      Decode .eml email receipts/invoices (quoted-printable & base64 UTF-8) and
      extract Subject, Date, Invoice Number, detected amounts, and plain text.

  node bin/cli.js cgt --prior-loss <n> --current-gains <n> --current-losses <n> [--discount-gains <n>] [--json]
      Calculate ATO CGT offsetting order, Net Capital Gain (18A), and Net Capital
      Loss Carried Forward (18V).

  node bin/cli.js phi --premium <n> --received <n> --rate <decimal> [--json]
      Verify Private Health Insurance rebate entitlement vs rebate received
      (e.g. --rate 0.082 for 8.2% Tier 2 rebate).

  node bin/cli.js pii-check <file-or-folder> [--json]
      Scan text/CSV/EML/Markdown files locally for Australian TFNs (ATO mod-11
      checksum), BSBs, Bank Account numbers, and Medicare numbers before sharing.

  node bin/cli.js redact <input-file> [--out <output-file>]
      Redact Australian TFNs, labelled BSBs, Bank Account numbers, and Medicare
      numbers from a text/CSV/EML/Markdown file locally (prints to stdout if --out omitted).

  node bin/cli.js --help
`);
}

function getFlagValue(args, flagName, defaultValue = undefined) {
  const idx = args.indexOf(flagName);
  if (idx === -1 || idx + 1 >= args.length) return defaultValue;
  return args[idx + 1];
}

function run(argv = process.argv.slice(2)) {
  if (argv.length === 0 || argv.includes('--help') || argv.includes('-h')) {
    printHelp();
    return 0;
  }

  const cmd = argv[0];
  const rest = argv.slice(1);
  const asJson = rest.includes('--json');

  if (cmd === 'inventory') {
    const target = rest.find((a) => !a.startsWith('-'));
    if (!target) {
      console.error('Error: inventory requires a <folder> path.');
      return 1;
    }
    const result = scanTaxFolder(target);
    if (asJson) {
      console.log(JSON.stringify(result, null, 2));
      return 0;
    }
    console.log(`Tax Folder: ${result.folder}`);
    console.log(`Total Files: ${result.totalFiles} | Suggested Mode: ${result.suggestedMode.toUpperCase()}\n`);
    for (const [, bucket] of Object.entries(result.categories)) {
      if (bucket.files.length === 0) continue;
      console.log(`[${bucket.label}] (${bucket.files.length})`);
      for (const f of bucket.files) {
        console.log(`  - [${f.sourceId}] ${f.relativePath}`);
      }
    }
    if (result.potentialDuplicates.length > 0) {
      console.log('\nPotential Duplicate Files (same name & size):');
      for (const d of result.potentialDuplicates) {
        console.log(`  ! [${d.duplicate.sourceId}] ${d.duplicate.relativePath} duplicates [${d.original.sourceId}] ${d.original.relativePath}`);
      }
    }
    if (result.recommendations.length > 0) {
      console.log('\nSubstantiation Reminders:');
      for (const rec of result.recommendations) {
        console.log(`  * ${rec}`);
      }
    }
    return 0;
  }

  if (cmd === 'wfh') {
    const target = rest.find((a) => !a.startsWith('-'));
    if (!target) {
      console.error('Error: wfh requires a <timesheet.csv> path.');
      return 1;
    }
    const rateStr = getFlagValue(rest, '--rate', '0.70');
    const rate = Number.parseFloat(rateStr);
    if (!Number.isFinite(rate) || rate <= 0) {
      console.error(`Error: invalid --rate value "${rateStr}".`);
      return 1;
    }
    const result = parseWfhCsv(target, { rate });
    if (asJson) {
      console.log(JSON.stringify(result, null, 2));
      return 0;
    }
    console.log(`WFH Timesheet: ${result.file}`);
    console.log(`Active Days: ${result.activeWorkingDays} / ${result.totalDateRows} dated rows (${result.zeroHourDays} zero-hour days)`);
    console.log(`Computed Hours (row sum): ${result.computedHours}`);
    if (result.reportedSummaryHours !== null) {
      console.log(`Reported Summary Hours:   ${result.reportedSummaryHours}`);
      if (result.hasDiscrepancy) {
        console.log(`WARNING: Discrepancy detected of ${result.discrepancyHours > 0 ? '+' : ''}${result.discrepancyHours} hours!`);
      } else {
        console.log('Summary Check:            EXACT MATCH');
      }
    }
    console.log(`Deduction @ $${result.ratePerHour.toFixed(2)}/hr:    $${result.deductionExact.toFixed(2)} (floor: $${result.deductionWholeDollarFloor}, rounded: $${result.deductionWholeDollarRounded})`);
    return 0;
  }

  if (cmd === 'eml') {
    const target = rest.find((a) => !a.startsWith('-'));
    if (!target) {
      console.error('Error: eml requires a <file-or-folder> path.');
      return 1;
    }
    const results = parseEmlTarget(target);
    if (asJson) {
      console.log(JSON.stringify(results, null, 2));
      return 0;
    }
    if (results.length === 0) {
      console.log('No .eml files found.');
      return 0;
    }
    for (const item of results) {
      console.log(`=== ${item.name} ===`);
      console.log(`Subject:  ${item.subject || '(none)'}`);
      console.log(`Date:     ${item.invoiceDate || item.date || '(none)'}`);
      if (item.invoiceNumber) console.log(`Invoice#: ${item.invoiceNumber}`);
      if (item.detectedAmounts.length > 0) console.log(`Amounts:  ${item.detectedAmounts.join(', ')}`);
      console.log(`Preview:\n${item.textPreview}\n`);
    }
    return 0;
  }

  if (cmd === 'cgt') {
    const result = calculateCgt({
      priorLoss: Number.parseFloat(getFlagValue(rest, '--prior-loss', '0')),
      currentGains: Number.parseFloat(getFlagValue(rest, '--current-gains', '0')),
      discountGains: Number.parseFloat(getFlagValue(rest, '--discount-gains', '0')),
      currentLosses: Number.parseFloat(getFlagValue(rest, '--current-losses', '0')),
    });
    if (asJson) {
      console.log(JSON.stringify(result, null, 2));
      return 0;
    }
    console.log('ATO CGT Calculation:');
    console.log(`  Total Current Year Capital Gains (18H):     $${result.totalCurrentYearCapitalGains_18H.toFixed(2)}`);
    console.log(`  Current-Year Losses Applied:                $${result.currentYearLossesApplied.toFixed(2)}`);
    console.log(`  Prior-Year Losses Applied:                  $${result.priorYearLossesApplied.toFixed(2)}`);
    console.log(`  50% CGT Discount Applied:                   $${result.cgtDiscountAmount.toFixed(2)}`);
    console.log(`  Net Capital Gain (18A):                     $${result.netCapitalGain_18A.toFixed(2)}`);
    console.log(`  Net Capital Loss Carried Forward (18V):     $${result.netCapitalLossCarriedForward_18V.toFixed(2)}`);
    return 0;
  }

  if (cmd === 'phi') {
    const result = calculatePhiAdjustment({
      rebatablePremium: Number.parseFloat(getFlagValue(rest, '--premium', '0')),
      rebateReceived: Number.parseFloat(getFlagValue(rest, '--received', '0')),
      entitledRebateRate: Number.parseFloat(getFlagValue(rest, '--rate', '0')),
    });
    if (asJson) {
      console.log(JSON.stringify(result, null, 2));
      return 0;
    }
    console.log('Private Health Insurance Rebate Check:');
    console.log(`  Rebatable Premium:   $${result.rebatablePremium.toFixed(2)}`);
    console.log(`  Rebate Received:     $${result.rebateReceived.toFixed(2)}`);
    console.log(`  Entitled Rebate:     $${result.entitledRebate.toFixed(2)} (${(result.entitledRebateRate * 100).toFixed(3)}%)`);
    console.log(`  Difference:          $${result.excessRebateClawback.toFixed(2)} (${result.direction})`);
    return 0;
  }

  if (cmd === 'pii-check') {
    const target = rest.find((a) => !a.startsWith('-'));
    if (!target) {
      console.error('Error: pii-check requires a <file-or-folder> path.');
      return 1;
    }
    const result = scanPathForPii(target);
    if (asJson) {
      console.log(JSON.stringify(result, null, 2));
      return 0;
    }
    console.log(`PII Scan Target: ${result.target}`);
    console.log(`Text Files Scanned: ${result.filesScanned} | Findings: ${result.totalFindings}`);
    for (const fileRes of result.results) {
      console.log(`\n  [ALERT] ${fileRes.name}:`);
      for (const f of fileRes.findings) {
        console.log(`    Line ${f.line}: ${f.type} (${f.confidence}) -> ${f.masked}`);
      }
    }
    if (result.totalFindings === 0) {
      console.log('Clean: no Australian TFN, labelled BSB, Bank Account, or Medicare numbers detected.');
    }
    return 0;
  }

  if (cmd === 'redact') {
    const target = rest.find((a) => !a.startsWith('-'));
    if (!target) {
      console.error('Error: redact requires an <input-file> path.');
      return 1;
    }
    const resolved = path.resolve(target);
    if (!fs.existsSync(resolved) || !fs.lstatSync(resolved).isFile()) {
      console.error(`Error: input file not found: ${resolved}`);
      return 1;
    }
    const redacted = redactPiiText(fs.readFileSync(resolved, 'utf8'));
    const outPath = getFlagValue(rest, '--out');
    if (outPath) {
      const resolvedOut = path.resolve(outPath);
      fs.writeFileSync(resolvedOut, redacted, 'utf8');
      console.log(`Redacted output written to: ${resolvedOut}`);
    } else {
      process.stdout.write(redacted);
    }
    return 0;
  }

  console.error(`Unknown command: ${cmd}. Run with --help for usage.`);
  return 1;
}

if (require.main === module) {
  try {
    process.exitCode = run();
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exitCode = 1;
  }
}

module.exports = { run };
