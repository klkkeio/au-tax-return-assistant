'use strict';

const { MAX_WALK_DEPTH, CATEGORY_RULES, classifyFile, scanTaxFolder } = require('./inventory');
const { parseCsvLine, parseWfhCsv } = require('./wfh');
const { decodeQuotedPrintable, decodeMimeHeaderWord, parseEmlFile, parseEmlTarget } = require('./eml');
const { calculateCgt, calculatePhiAdjustment } = require('./calculator');
const { isValidAustralianTfn, scanTextForPii, redactPiiText, scanPathForPii } = require('./pii');

module.exports = {
  MAX_WALK_DEPTH,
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
  isValidAustralianTfn,
  scanTextForPii,
  redactPiiText,
  scanPathForPii,
};
