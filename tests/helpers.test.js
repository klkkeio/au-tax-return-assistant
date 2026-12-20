'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const {
  classifyFile,
  scanTaxFolder,
  parseWfhCsv,
  decodeQuotedPrintable,
  parseEmlFile,
  calculateCgt,
  calculatePhiAdjustment,
  isValidAustralianTfn,
  scanTextForPii,
  redactPiiText,
} = require('../src');

test('classifyFile categorises common Australian tax documents accurately', () => {
  assert.equal(classifyFile('Financial Package 2026.pdf'), 'tax-return-draft');
  assert.equal(classifyFile('ATO - Income Statement 2025-26.pdf'), 'income-statement');
  assert.equal(classifyFile('HBF Tax Statement 2025-26.pdf'), 'private-health-insurance');
  assert.equal(classifyFile('Moomoo FY25-26 Summary.pdf'), 'broker-investments');
  assert.equal(classifyFile('Timesheet 2025-26.csv'), 'wfh-timesheet');
  assert.equal(classifyFile('education/invoice-001.eml'), 'self-education');
  assert.equal(classifyFile('investmentproperty/Landlord Insurance.pdf'), 'investment-property');
  assert.equal(classifyFile('Dell-Monitor-INV-12345.pdf'), 'work-deductions');
});

test('scanTaxFolder categorises files and detects review vs prep mode', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'au-tax-inv-'));
  try {
    fs.mkdirSync(path.join(tmpDir, 'education'));
    fs.writeFileSync(path.join(tmpDir, 'HBF Tax Statement.pdf'), 'dummy');
    fs.writeFileSync(path.join(tmpDir, 'Timesheet 2026.csv'), 'dummy');
    fs.writeFileSync(path.join(tmpDir, 'education', 'course.eml'), 'dummy');

    const prepRes = scanTaxFolder(tmpDir);
    assert.equal(prepRes.suggestedMode, 'prep');
    assert.equal(prepRes.totalFiles, 3);
    assert.equal(prepRes.categories['private-health-insurance'].files.length, 1);
    assert.equal(prepRes.categories['wfh-timesheet'].files.length, 1);
    assert.equal(prepRes.categories['self-education'].files.length, 1);

    fs.writeFileSync(path.join(tmpDir, 'Individual Tax Return Draft.pdf'), 'dummy');
    const reviewRes = scanTaxFolder(tmpDir);
    assert.equal(reviewRes.suggestedMode, 'review');
    assert.equal(reviewRes.totalFiles, 4);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('parseWfhCsv independently sums rows and detects header discrepancy', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'au-tax-wfh-'));
  try {
    const csvFile = path.join(tmpDir, 'timesheet.csv');
    fs.writeFileSync(
      csvFile,
      [
        'Timesheet FY 2025-2026,,,',
        'Total Working Hours,20.00,,',
        ',,,',
        'Date,Day,Total Hours,Notes',
        '02/07/2025,Wednesday,8.25,Regular shift',
        '07/07/2025,Monday,8.00,Regular shift',
        '09/07/2025,Wednesday,0.00,Annual Leave',
        '14/07/2025,Monday,7.75,Regular shift',
      ].join('\n'),
      'utf8'
    );

    const res = parseWfhCsv(csvFile, { rate: 0.7 });
    assert.equal(res.totalDateRows, 4);
    assert.equal(res.activeWorkingDays, 3);
    assert.equal(res.zeroHourDays, 1);
    assert.equal(res.reportedSummaryHours, 20);
    assert.equal(res.computedHours, 24);
    assert.equal(res.hasDiscrepancy, true);
    assert.equal(res.discrepancyHours, 4);
    assert.equal(res.deductionExact, 16.8);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('parseEmlFile decodes quoted-printable UTF-8 CJK invoice emails', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'au-tax-eml-'));
  try {
    const emlFile = path.join(tmpDir, 'receipt.eml');
    const sampleEml = [
      'From: billing@example.com',
      'Date: Mon, 7 Jul 2025 10:00:00 +0800',
      'Subject: =?UTF-8?B?6Zu75a2Q55m856Wo6ZaL56uL6YCa55+l?=',
      'Content-Type: multipart/alternative; boundary="BOUNDARY123"',
      '',
      '--BOUNDARY123',
      'Content-Type: text/plain; charset=utf-8',
      'Content-Transfer-Encoding: quoted-printable',
      '',
      '=E7=99=BC=E7=A5=A8=E8=99=9F=E7=A2=BC=EF=BC=9AAB12345678',
      '=E7=99=BC=E7=A5=A8=E9=87=91=E9=A1=8D=EF=BC=9A$4,500',
      '=E9=96=8B=E7=AB=8B=E6=97=A5=E6=9C=9F=EF=BC=9A2025-07-07',
      '--BOUNDARY123--',
    ].join('\r\n');

    fs.writeFileSync(emlFile, sampleEml, 'utf8');
    const parsed = parseEmlFile(emlFile);
    assert.equal(parsed.subject, '電子發票開立通知');
    assert.equal(parsed.invoiceNumber, 'AB12345678');
    assert.equal(parsed.invoiceDate, '2025-07-07');
    assert.ok(parsed.detectedAmounts.includes('$4,500'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('decodeQuotedPrintable handles soft line breaks and UTF-8 bytes', () => {
  assert.equal(decodeQuotedPrintable('Hello=\r\n =E4=B8=96=E7=95=8C'), 'Hello 世界');
});

test('calculateCgt applies ATO loss offset order before 50% discount', () => {
  // Scenario 1: Losses exceed gains -> Net Capital Gain = 0, carry forward increases
  const lossRes = calculateCgt({ priorLoss: 5000, currentGains: 100, currentLosses: 1200 });
  assert.equal(lossRes.netCapitalGain_18A, 0);
  assert.equal(lossRes.currentYearLossesApplied, 100);
  assert.equal(lossRes.priorYearLossesApplied, 0);
  assert.equal(lossRes.netCapitalLossCarriedForward_18V, 6100);

  // Scenario 2: Gains exceed losses -> apply losses to non-discount first, then discount gains, then 50% discount
  const gainRes = calculateCgt({ priorLoss: 1000, currentGains: 5000, discountGains: 4000, currentLosses: 500 });
  // Non-discount = 1000 -> wiped by 500 current loss + 500 prior loss. Remaining prior loss = 500.
  // Discount gains = 4000 - 500 prior loss = 3500 -> 50% discount = 1750.
  assert.equal(gainRes.netCapitalGain_18A, 1750);
  assert.equal(gainRes.cgtDiscountAmount, 1750);
  assert.equal(gainRes.netCapitalLossCarriedForward_18V, 0);
});

test('calculatePhiAdjustment calculates Tier clawback accurately', () => {
  const res = calculatePhiAdjustment({
    rebatablePremium: 2400,
    rebateReceived: 590,
    entitledRebateRate: 0.082,
  });
  assert.equal(res.entitledRebate, 196.8);
  assert.equal(res.excessRebateClawback, 393.2);
  assert.equal(res.direction, 'clawback-payable');
});

test('scanTaxFolder assigns sequential Source IDs and detects duplicate files', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'au-tax-dup-'));
  try {
    fs.mkdirSync(path.join(tmpDir, 'copy'));
    fs.writeFileSync(path.join(tmpDir, 'receipt.pdf'), 'identical-content');
    fs.writeFileSync(path.join(tmpDir, 'copy', 'receipt.pdf'), 'identical-content');

    const res = scanTaxFolder(tmpDir);
    assert.equal(res.sourceRegister.length, 2);
    assert.equal(res.sourceRegister[0].sourceId, 'S001');
    assert.equal(res.sourceRegister[1].sourceId, 'S002');
    assert.equal(res.potentialDuplicates.length, 1);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('PII detector validates ATO TFN checksum and redacts TFN, BSB, Account, and Medicare', () => {
  // 123 456 782 satisfies ATO mod-11 weights [1,4,3,7,5,8,6,9,10] (sum = 253 = 23 * 11)
  assert.equal(isValidAustralianTfn('123456782'), true);
  assert.equal(isValidAustralianTfn('123456789'), false);

  const sample = [
    'Taxpayer TFN: 123 456 782',
    'Refund EFT: BSB 062-000 Acc 12345678',
    'Medicare Number: 2123 45678 1',
  ].join('\n');

  const findings = scanTextForPii(sample);
  const types = findings.map((f) => f.type);
  assert.ok(types.includes('TFN'));
  assert.ok(types.includes('BSB'));
  assert.ok(types.includes('BANK_ACCOUNT'));
  assert.ok(types.includes('MEDICARE'));

  const redacted = redactPiiText(sample);
  assert.doesNotMatch(redacted, /123 456 782/);
  assert.doesNotMatch(redacted, /062-000/);
  assert.doesNotMatch(redacted, /12345678/);
  assert.doesNotMatch(redacted, /2123 45678 1/);
  assert.match(redacted, /\[REDACTED-TFN\]/);
  assert.match(redacted, /\[REDACTED-BSB\]/);
  assert.match(redacted, /\[REDACTED-ACCOUNT\]/);
  assert.match(redacted, /\[REDACTED-MEDICARE\]/);
});
