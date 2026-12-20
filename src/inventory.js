'use strict';

const fs = require('node:fs');
const path = require('node:path');

const MAX_WALK_DEPTH = 12;

const CATEGORY_RULES = [
  {
    category: 'tax-return-draft',
    label: 'Tax Return Package / Draft / Final',
    patterns: [/tax\s*return/i, /financial\s*package/i, /notice\s*of\s*assessment/i, /\bnoa\b/i, /individual\s*return/i],
  },
  {
    category: 'income-statement',
    label: 'ATO Income Statements / PAYG',
    patterns: [/income\s*statement/i, /payg/i, /payment\s*summary/i, /payslip/i],
  },
  {
    category: 'private-health-insurance',
    label: 'Private Health Insurance (PHI)',
    patterns: [/\bhbf\b/i, /\bbupa\b/i, /\bmedibank\b/i, /\bnib\b/i, /\bhcf\b/i, /\bahm\b/i, /health\s*insur/i, /\bphi\b/i],
  },
  {
    category: 'broker-investments',
    label: 'Broker / Shares / ETF / AMMA Statements',
    patterns: [/moomoo/i, /commsec/i, /stake/i, /ibkr/i, /interactive\s*brokers/i, /sharesight/i, /vanguard/i, /betashares/i, /computershare/i, /link\s*market/i, /\bamma\b/i, /\bcgt\b/i, /dividend/i],
  },
  {
    category: 'wfh-timesheet',
    label: 'WFH Timesheet / Hours Log',
    patterns: [/timesheet/i, /\bwfh\b/i, /work\s*from\s*home/i, /home\s*office/i],
  },
  {
    category: 'self-education',
    label: 'Self-Education & Courses (Item D4)',
    patterns: [/education/i, /course/i, /tuition/i, /certif/i, /training/i, /發票/i, /udemy/i, /coursera/i],
  },
  {
    category: 'investment-property',
    label: 'Investment Property (Item 21 Rent)',
    patterns: [
      /investment\s*property/i,
      /rental/i,
      /landlord/i,
      /depreciation/i,
      /\bbmt\b/i,
      /settlement/i,
      /council\s*rate/i,
      /shire\s*rate/i,
      /water\s*corp/i,
      /strata/i,
      /body\s*corp/i,
      /driveway\s*insur/i,
      /building\s*inspect/i,
      /sales\s*contract/i,
      /statement\s*#\d+/i,
      /property\s*manag/i,
    ],
  },
  {
    category: 'work-deductions',
    label: 'Work Equipment & Subscriptions (Item D5)',
    patterns: [/monitor/i, /laptop/i, /keyboard/i, /desk/i, /chair/i, /copilot/i, /subscription/i, /officeworks/i, /jb\s*hi-?fi/i, /\binv[-_ ]?\d+/i],
  },
  {
    category: 'bank-statements',
    label: 'Bank / Credit Card / Loan Statements',
    patterns: [/westpac/i, /\bcba\b/i, /commbank/i, /\banz\b/i, /\bnab\b/i, /ing\b/i, /macquarie/i, /bank\s*statement/i, /interest\s*summary/i, /credit\s*card/i, /mortgage/i],
  },
];

function walkFiles(rootDir, currentDir = rootDir, results = [], depth = 0, skippedSymlinks = []) {
  if (depth > MAX_WALK_DEPTH) return results;
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isSymbolicLink()) {
      skippedSymlinks.push(path.relative(rootDir, fullPath).split(path.sep).join('/'));
      continue;
    }
    if (entry.isDirectory()) {
      walkFiles(rootDir, fullPath, results, depth + 1, skippedSymlinks);
    } else if (entry.isFile()) {
      const stat = fs.lstatSync(fullPath);
      if (stat.isSymbolicLink()) {
        skippedSymlinks.push(path.relative(rootDir, fullPath).split(path.sep).join('/'));
        continue;
      }
      const relPath = path.relative(rootDir, fullPath).split(path.sep).join('/');
      results.push({
        relativePath: relPath,
        name: entry.name,
        ext: path.extname(entry.name).toLowerCase(),
        sizeBytes: stat.size,
      });
    }
  }
  return results;
}

function classifyFile(relativePath) {
  const normalized = relativePath.toLowerCase();
  const dirParts = normalized.split('/');

  // Folder-level hints take precedence for well-organised subfolders
  if (dirParts.some((p) => p.includes('investmentproperty') || p.includes('investment-property') || p === 'rental' || p === 'property')) {
    return 'investment-property';
  }
  if (dirParts.some((p) => p === 'education' || p === 'self-education' || p === 'courses')) {
    return 'self-education';
  }

  for (const rule of CATEGORY_RULES) {
    if (rule.patterns.some((rx) => rx.test(relativePath))) {
      return rule.category;
    }
  }
  return 'other';
}

function scanTaxFolder(targetDir) {
  const resolved = path.resolve(targetDir);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Directory not found: ${resolved}`);
  }
  const stat = fs.lstatSync(resolved);
  if (!stat.isDirectory()) {
    throw new Error(`Path is not a directory: ${resolved}`);
  }

  const skippedSymlinks = [];
  const files = walkFiles(resolved, resolved, [], 0, skippedSymlinks).sort((a, b) =>
    a.relativePath.localeCompare(b.relativePath)
  );
  const categories = {};

  for (const rule of CATEGORY_RULES) {
    categories[rule.category] = { label: rule.label, files: [] };
  }
  categories.other = { label: 'Other / Uncategorised Files', files: [] };

  const sourceRegister = [];
  const potentialDuplicates = [];
  const byNameSize = new Map();

  files.forEach((file, idx) => {
    const sourceId = `S${String(idx + 1).padStart(3, '0')}`;
    const category = classifyFile(file.relativePath);
    const enriched = { sourceId, category, ...file };
    categories[category].files.push(enriched);
    sourceRegister.push(enriched);

    const dupKey = `${file.name.toLowerCase()}|${file.sizeBytes}`;
    if (byNameSize.has(dupKey)) {
      potentialDuplicates.push({
        original: byNameSize.get(dupKey),
        duplicate: { sourceId, relativePath: file.relativePath, sizeBytes: file.sizeBytes },
      });
    } else {
      byNameSize.set(dupKey, { sourceId, relativePath: file.relativePath, sizeBytes: file.sizeBytes });
    }
  });

  const recommendations = [];
  if (categories['income-statement'].files.length === 0) {
    recommendations.push('No ATO Income Statement detected — verify against ATO Pre-fill and archive PDF for 5 years.');
  }
  if (categories['private-health-insurance'].files.length === 0) {
    recommendations.push('No Private Health Insurance Tax Statement detected — add if you held private hospital cover.');
  }
  if (categories['wfh-timesheet'].files.length > 0) {
    recommendations.push('WFH timesheet detected — ensure at least 1 FY electricity/gas/internet/phone bill is archived alongside it.');
  }
  if (categories['broker-investments'].files.length > 0) {
    recommendations.push('Broker statement(s) detected — ensure official ETF AMMA Statements are archived and check for US/foreign trades & dividends.');
  }
  if (categories['investment-property'].files.length > 0) {
    recommendations.push('Investment property files detected — confirm Annual Property Manager Summary, Bank Mortgage Interest Certificate, Landlord Insurance, and QS/BMT Schedule are all present.');
  }

  const suggestedMode = categories['tax-return-draft'].files.length > 0 ? 'review' : 'prep';

  return {
    folder: resolved,
    totalFiles: files.length,
    suggestedMode,
    categories,
    sourceRegister,
    potentialDuplicates,
    skippedSymlinks,
    recommendations,
  };
}

module.exports = {
  MAX_WALK_DEPTH,
  CATEGORY_RULES,
  classifyFile,
  scanTaxFolder,
};
