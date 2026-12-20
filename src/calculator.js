'use strict';

function round2(n) {
  return Math.round(n * 100) / 100;
}

/**
 * Applies ATO Capital Gains Tax (CGT) offsetting order:
 * 1. Apply current-year capital losses against current-year capital gains (non-discount gains first to maximise discount).
 * 2. Apply prior-year net capital losses against any remaining current-year capital gains.
 * 3. Apply 50% CGT discount ONLY to remaining eligible discount gains (>12 months holding period).
 * 4. Any unused capital losses carry forward to future income years (Item 18V).
 */
function calculateCgt({ priorLoss = 0, currentGains = 0, discountGains = 0, currentLosses = 0 } = {}) {
  const pLoss = Math.max(0, Number(priorLoss) || 0);
  const cGains = Math.max(0, Number(currentGains) || 0);
  const dGains = Math.min(cGains, Math.max(0, Number(discountGains) || 0));
  const nonDiscountGains = round2(cGains - dGains);
  const cLosses = Math.max(0, Number(currentLosses) || 0);

  let remNonDiscount = nonDiscountGains;
  let remDiscount = dGains;
  let remCurrentLoss = cLosses;
  let remPriorLoss = pLoss;

  // Step 1: Current-year losses against non-discount gains first, then discount gains
  const clAppliedNonDisc = Math.min(remNonDiscount, remCurrentLoss);
  remNonDiscount = round2(remNonDiscount - clAppliedNonDisc);
  remCurrentLoss = round2(remCurrentLoss - clAppliedNonDisc);

  const clAppliedDisc = Math.min(remDiscount, remCurrentLoss);
  remDiscount = round2(remDiscount - clAppliedDisc);
  remCurrentLoss = round2(remCurrentLoss - clAppliedDisc);

  // Step 2: Prior-year losses against remaining non-discount gains, then discount gains
  const plAppliedNonDisc = Math.min(remNonDiscount, remPriorLoss);
  remNonDiscount = round2(remNonDiscount - plAppliedNonDisc);
  remPriorLoss = round2(remPriorLoss - plAppliedNonDisc);

  const plAppliedDisc = Math.min(remDiscount, remPriorLoss);
  remDiscount = round2(remDiscount - plAppliedDisc);
  remPriorLoss = round2(remPriorLoss - plAppliedDisc);

  // Step 3: 50% CGT discount on remaining eligible discount gains
  const discountedGain = round2(remDiscount * 0.5);
  const netCapitalGain = round2(remNonDiscount + discountedGain);

  // Step 4: Carried-forward unapplied net capital loss (Item 18V)
  const netCapitalLossCarriedForward = round2(remCurrentLoss + remPriorLoss);

  return {
    inputs: {
      priorLoss: pLoss,
      currentGains: cGains,
      discountGains: dGains,
      nonDiscountGains,
      currentLosses: cLosses,
    },
    currentYearLossesApplied: round2(clAppliedNonDisc + clAppliedDisc),
    priorYearLossesApplied: round2(plAppliedNonDisc + plAppliedDisc),
    cgtDiscountAmount: round2(remDiscount - discountedGain),
    totalCurrentYearCapitalGains_18H: cGains,
    netCapitalGain_18A: netCapitalGain,
    netCapitalLossCarriedForward_18V: netCapitalLossCarriedForward,
  };
}

/**
 * Computes Private Health Insurance (PHI) rebate adjustment (clawback or extra offset).
 */
function calculatePhiAdjustment({ rebatablePremium = 0, rebateReceived = 0, entitledRebateRate = 0 } = {}) {
  const premium = Math.max(0, Number(rebatablePremium) || 0);
  const received = Math.max(0, Number(rebateReceived) || 0);
  const rate = Math.max(0, Number(entitledRebateRate) || 0);

  const entitledRebate = round2(premium * rate);
  const excessRebateClawback = round2(received - entitledRebate);

  return {
    rebatablePremium: premium,
    rebateReceived: received,
    entitledRebateRate: rate,
    entitledRebate,
    excessRebateClawback,
    direction:
      excessRebateClawback > 0
        ? 'clawback-payable'
        : excessRebateClawback < 0
          ? 'additional-offset-refundable'
          : 'balanced',
  };
}

module.exports = {
  calculateCgt,
  calculatePhiAdjustment,
};
