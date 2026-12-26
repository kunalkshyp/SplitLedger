import { PercentageEntry, SplitAllocation } from '@/domain/entities/types';
import { ValidationError } from '@/domain/errors/LedgerError';

function assertPositiveIntegerMinor(amountMinor: number, label: string): void {
  if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
    throw new ValidationError(`${label} must be a positive integer in paise.`);
  }
}

function assertNonNegativeIntegerMinor(amountMinor: number, label: string): void {
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 0) {
    throw new ValidationError(`${label} must be a non-negative integer in paise.`);
  }
}

function assertUniqueMemberIds(memberIds: string[], context: string): void {
  if (memberIds.length === 0) {
    throw new ValidationError(`${context} must include at least one member.`);
  }
  const unique = new Set(memberIds);
  if (unique.size !== memberIds.length) {
    throw new ValidationError(`${context} contains duplicate members.`);
  }
}

/**
 * Equal split with deterministic remainder distribution:
 * First (totalMinor % n) members in the provided order receive +1 paisa.
 */
export function calculateEqualSplit(
  totalMinor: number,
  memberIds: string[],
): SplitAllocation[] {
  assertPositiveIntegerMinor(totalMinor, 'Expense amount');
  assertUniqueMemberIds(memberIds, 'Participants');

  const count = memberIds.length;
  const baseShare = Math.floor(totalMinor / count);
  const remainder = totalMinor % count;

  return memberIds.map((memberId, index) => ({
    memberId,
    amountMinor: baseShare + (index < remainder ? 1 : 0),
  }));
}

/**
 * Exact split validation: each entry must be a non-negative integer
 * and the sum must equal totalMinor exactly.
 */
export function calculateExactSplit(
  totalMinor: number,
  entries: SplitAllocation[],
): SplitAllocation[] {
  assertPositiveIntegerMinor(totalMinor, 'Expense amount');
  assertUniqueMemberIds(
    entries.map((e) => e.memberId),
    'Exact split participants',
  );

  let sum = 0;
  for (const entry of entries) {
    assertNonNegativeIntegerMinor(entry.amountMinor, `Share for ${entry.memberId}`);
    sum += entry.amountMinor;
  }

  if (sum !== totalMinor) {
    throw new ValidationError(
      `Exact split total (${sum} paise) does not match expense total (${totalMinor} paise).`,
    );
  }

  return entries.map((e) => ({ memberId: e.memberId, amountMinor: e.amountMinor }));
}

/**
 * Converts a percentage (up to 2 decimal places) to integer basis points (100% = 10000 bps)
 * without floating-point rounding drift.
 */
export function percentageToBasisPoints(percentage: number): number {
  if (!Number.isFinite(percentage) || percentage < 0 || percentage > 100) {
    throw new ValidationError(`Percentage (${percentage}) must be between 0 and 100.`);
  }
  const bps = Math.round(percentage * 100);
  if (Math.abs(percentage * 100 - bps) > 1e-6) {
    throw new ValidationError(`Percentage (${percentage}) supports at most 2 decimal places.`);
  }
  return bps;
}

/**
 * Percentage split with deterministic largest-remainder paise distribution.
 * Percentages must sum to 100% (10,000 basis points).
 */
export function calculatePercentageSplit(
  totalMinor: number,
  entries: PercentageEntry[],
): SplitAllocation[] {
  assertPositiveIntegerMinor(totalMinor, 'Expense amount');
  assertUniqueMemberIds(
    entries.map((e) => e.memberId),
    'Percentage split participants',
  );

  const bpsEntries = entries.map((entry, index) => ({
    memberId: entry.memberId,
    index,
    bps: percentageToBasisPoints(entry.percentage),
  }));

  const totalBps = bpsEntries.reduce((acc, e) => acc + e.bps, 0);
  if (totalBps !== 10000) {
    throw new ValidationError(
      `Percentages must total 100% (currently ${(totalBps / 100).toFixed(2)}%).`,
    );
  }

  const provisional = bpsEntries.map((entry) => {
    const numerator = totalMinor * entry.bps;
    const floorAmount = Math.floor(numerator / 10000);
    const remainderWeight = numerator % 10000;
    return {
      memberId: entry.memberId,
      index: entry.index,
      amountMinor: floorAmount,
      remainderWeight,
    };
  });

  const allocated = provisional.reduce((acc, item) => acc + item.amountMinor, 0);
  let remainingPaise = totalMinor - allocated;

  // Largest remainder first; tie-break by stable original input order.
  const rankedForRemainder = [...provisional].sort((a, b) => {
    if (b.remainderWeight !== a.remainderWeight) {
      return b.remainderWeight - a.remainderWeight;
    }
    return a.index - b.index;
  });

  for (let i = 0; i < remainingPaise; i++) {
    const target = rankedForRemainder[i];
    if (target) {
      target.amountMinor += 1;
    }
  }

  return provisional.map((item) => ({
    memberId: item.memberId,
    amountMinor: item.amountMinor,
  }));
}

/**
 * Validates payer allocations for single or multiple payers.
 */
export function validatePayerAllocations(
  totalMinor: number,
  payers: SplitAllocation[],
): SplitAllocation[] {
  assertPositiveIntegerMinor(totalMinor, 'Expense amount');
  assertUniqueMemberIds(
    payers.map((p) => p.memberId),
    'Payers',
  );

  let sum = 0;
  for (const payer of payers) {
    assertPositiveIntegerMinor(payer.amountMinor, `Payer amount for ${payer.memberId}`);
    sum += payer.amountMinor;
  }

  if (sum !== totalMinor) {
    throw new ValidationError(
      `Payer contributions (${sum} paise) must equal expense total (${totalMinor} paise).`,
    );
  }

  return payers.map((p) => ({ memberId: p.memberId, amountMinor: p.amountMinor }));
}
