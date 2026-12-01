/** Informational landing calculation only; this does not determine payment fees. */
export type LandingCalculation =
  | { ok: true; amount: number; fee: number; net: number }
  | { ok: false; reason: 'invalid-amount' | 'invalid-rate' };

/** Parse the approved input range without binary floating-point arithmetic. */
export function decimalToCents(value: string): number | null {
  const normalized = value.trim();
  if (!/^\d{1,7}(?:[.,]\d{1,2})?$/.test(normalized)) return null;
  const [whole, fraction = ''] = normalized.replace(',', '.').split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

export function calculateLandingAmount(
  value: string,
  commissionBasisPoints: number,
): LandingCalculation {
  const amount = decimalToCents(value);
  if (amount === null || amount <= 0) return { ok: false, reason: 'invalid-amount' };
  if (
    !Number.isSafeInteger(commissionBasisPoints) ||
    commissionBasisPoints < 0 ||
    commissionBasisPoints > 10_000
  ) return { ok: false, reason: 'invalid-rate' };

  // Round the commission once, half up, in integer cents. No fixed fee or tax.
  const fee = Number((BigInt(amount) * BigInt(commissionBasisPoints) + 5_000n) / 10_000n);
  return { ok: true, amount, fee, net: amount - fee };
}

/** Highest fixed charge per collection the Core accepts (Q100.00, `MAX_FIXED`). */
export const MAX_FIXED_FEE_CENTS = 10_000;

/**
 * The commission of one link collection exactly as the Core charges it
 * (`app/models/cash_out.py::compute_collection_fee`, D-5): the percentage
 * rounded DOWN to the cent, plus the fixed charge, capped at the amount — a
 * collection smaller than the commission is kept whole and nets zero. Used when
 * the page states the tenant's real rate (percentage + fixed); the older
 * percentage-only path above keeps its half-up rounding for the sites on it.
 */
export function calculateCollectionAmount(
  value: string,
  commissionBasisPoints: number,
  fixedFeeCents: number,
): LandingCalculation {
  const amount = decimalToCents(value);
  if (amount === null || amount <= 0) return { ok: false, reason: 'invalid-amount' };
  if (
    !Number.isSafeInteger(commissionBasisPoints) || commissionBasisPoints < 0 || commissionBasisPoints > 10_000 ||
    !Number.isSafeInteger(fixedFeeCents) || fixedFeeCents < 0 || fixedFeeCents > MAX_FIXED_FEE_CENTS
  ) return { ok: false, reason: 'invalid-rate' };

  const percentage = Number((BigInt(amount) * BigInt(commissionBasisPoints)) / 10_000n);
  const fee = Math.min(amount, percentage + fixedFeeCents);
  return { ok: true, amount, fee, net: amount - fee };
}

/** A visitor-typed percentage from 0 to 100 with up to two decimals, as basis points. */
export function percentageToBasisPoints(value: string): number | null {
  const basisPoints = decimalToCents(value);
  return basisPoints === null || basisPoints > 10_000 ? null : basisPoints;
}

/**
 * Illustrative estimate with a percentage the VISITOR enters. The page holds no
 * tenant rate: an empty or invalid percentage is an error, never a default.
 */
export function calculateWithPercentage(amount: string, percentage: string): LandingCalculation {
  return calculateLandingAmount(amount, percentageToBasisPoints(percentage) ?? -1);
}
