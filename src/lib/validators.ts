export const MAX_TITLE_LEN = 120;
export const MAX_DESC_LEN = 500;
export const MAX_REASON_LEN = 300;
export const MAX_MILESTONES = 20;
export const MAX_SPLIT_RECIPIENTS = 20;
export const MAX_DEADLINE_DAYS = 3650;
export const MAX_BPS = 10000;

export function isValidGnoAddress(addr: string): boolean {
  const clean = addr.trim();
  return /^g1[0-9a-z]{38}$/.test(clean);
}

/**
 * Converts a decimal GNOT string (up to 6 fractional digits) into integer ugnot
 * without floating-point multiplication precision issues.
 */
export function parseGnotToUgnot(raw: string): number {
  const clean = raw.trim();
  if (!/^\d+(\.\d+)?$/.test(clean)) return 0;
  const [wholePart, fracPart = ""] = clean.split(".");
  if (fracPart.length > 6) return 0;
  const paddedFrac = fracPart.padEnd(6, "0");
  const whole = Number(wholePart);
  const frac = Number(paddedFrac);
  if (!Number.isSafeInteger(whole) || whole > 9_000_000_000) return 0;
  const combined = whole * 1_000_000 + frac;
  if (!Number.isSafeInteger(combined) || combined <= 0) return 0;
  return combined;
}

export function encodeMilestoneLabels(labels: string[]): string {
  const cleaned = labels.map((l) => l.replace(/[\r\n]+/g, " ").trim());
  return `v2:${cleaned.join("\n")}`;
}

export function computeBpsSplit(
  amountUgnot: number,
  bpsList: number[]
): { payouts: number[]; remainder: number; valid: boolean } {
  const zeroResult = { payouts: bpsList.map(() => 0), remainder: 0, valid: false };
  if (!Number.isSafeInteger(amountUgnot) || amountUgnot <= 0 || bpsList.length < 2) {
    return zeroResult;
  }
  if (bpsList.some((bps) => !Number.isInteger(bps) || bps <= 0 || bps > MAX_BPS)) {
    return zeroResult;
  }
  const sumBps = bpsList.reduce((sum, bps) => sum + bps, 0);
  if (sumBps !== MAX_BPS) {
    return zeroResult;
  }

  // BigInt keeps the intermediate amount*bps multiplication exact even near MAX_SAFE_INTEGER.
  const amount = BigInt(amountUgnot);
  const payouts = bpsList.map((bps) => Number((amount * BigInt(bps)) / BigInt(MAX_BPS)));
  const distributed = payouts.reduce((sum, value) => sum + value, 0);
  const remainder = amountUgnot - distributed;
  if (remainder > 0) payouts[0] += remainder;
  return { payouts, remainder, valid: true };
}
