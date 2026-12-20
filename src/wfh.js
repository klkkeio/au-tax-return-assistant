'use strict';

const fs = require('node:fs');
const path = require('node:path');

function parseCsvLine(line) {
  const fields = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

function isDateLike(value) {
  return /^\d{1,2}[/-]\d{1,2}[/-]\d{2,4}$/.test(value) || /^\d{4}[/-]\d{1,2}[/-]\d{1,2}$/.test(value);
}

function parseWfhCsv(csvPath, options = {}) {
  const rate = typeof options.rate === 'number' && Number.isFinite(options.rate) ? options.rate : 0.7;
  const resolved = path.resolve(csvPath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`CSV file not found: ${resolved}`);
  }

  const raw = fs.readFileSync(resolved, 'utf8').replace(/^\uFEFF/, '');
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const rows = lines.map(parseCsvLine);

  let reportedSummaryHours = null;
  let headerRowIndex = -1;
  let hoursColIndex = -1;
  let dateColIndex = 0;

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const firstCell = (row[0] || '').toLowerCase();

    // Detect summary metadata row like "Total Working Hours,671.25"
    if (reportedSummaryHours === null && /total\s*(working\s*)?hours/i.test(firstCell)) {
      const candidate = Number.parseFloat(row[1]);
      if (Number.isFinite(candidate)) {
        reportedSummaryHours = candidate;
      }
    }

    // Detect table header row containing Date + Hours
    const foundDateCol = row.findIndex((c) => /^date$/i.test(c));
    const foundHoursCol = row.findIndex((c) => /^(total\s*)?hours(\s*worked)?$/i.test(c));
    if (foundDateCol !== -1 && foundHoursCol !== -1) {
      headerRowIndex = i;
      dateColIndex = foundDateCol;
      hoursColIndex = foundHoursCol;
      break;
    }
  }

  if (headerRowIndex === -1 || hoursColIndex === -1) {
    throw new Error('Could not find a table header row with Date and Hours columns in the CSV.');
  }

  let computedHours = 0;
  let totalDateRows = 0;
  let activeWorkingDays = 0;
  let zeroHourDays = 0;
  const invalidRows = [];

  for (let i = headerRowIndex + 1; i < rows.length; i += 1) {
    const row = rows[i];
    const dateVal = row[dateColIndex] || '';
    const hoursRaw = row[hoursColIndex] || '';

    if (!isDateLike(dateVal)) {
      // Check if a trailing footer row has a reported total
      if (/total/i.test(dateVal) && reportedSummaryHours === null) {
        const footerVal = Number.parseFloat(hoursRaw);
        if (Number.isFinite(footerVal)) reportedSummaryHours = footerVal;
      }
      continue;
    }

    totalDateRows += 1;
    const hours = Number.parseFloat(hoursRaw);
    if (!Number.isFinite(hours) || hours < 0) {
      invalidRows.push({ line: i + 1, date: dateVal, rawValue: hoursRaw });
      continue;
    }

    computedHours += hours;
    if (hours > 0) {
      activeWorkingDays += 1;
    } else {
      zeroHourDays += 1;
    }
  }

  computedHours = Math.round(computedHours * 100) / 100;
  const deductionExact = Math.round(computedHours * rate * 100) / 100;
  const discrepancyHours =
    reportedSummaryHours !== null ? Math.round((computedHours - reportedSummaryHours) * 100) / 100 : null;

  return {
    file: resolved,
    ratePerHour: rate,
    totalDateRows,
    activeWorkingDays,
    zeroHourDays,
    reportedSummaryHours,
    computedHours,
    discrepancyHours,
    hasDiscrepancy: discrepancyHours !== null && Math.abs(discrepancyHours) > 0.001,
    deductionExact,
    deductionWholeDollarFloor: Math.floor(deductionExact),
    deductionWholeDollarRounded: Math.round(deductionExact),
    invalidRows,
  };
}

module.exports = {
  parseCsvLine,
  parseWfhCsv,
};
