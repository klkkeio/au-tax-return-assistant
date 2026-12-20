'use strict';

const { CATEGORY_RULES, classifyFile, scanTaxFolder } = require('./inventory');
const { parseCsvLine, parseWfhCsv } = require('./wfh');
const { decodeQuotedPrintable, decodeMimeHeaderWord, parseEmlFile, parseEmlTarget } = require('./eml');
const { calculateCgt, calculatePhiAdjustment } = require('./calculator');

module.exports = {
  CATEGORY_RULES,
  classifyFile,
  scanTaxFolder,
  parseCsvLine,
  parseWfhCsv,
  decodeQuotedPrintable,
  decodeMimeHeaderWord,
  parseEmlFile,
  parseEmlTarget,
  calculateCgt,
  calculatePhiAdjustment,
};
