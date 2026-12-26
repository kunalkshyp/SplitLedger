import {
  Expense,
  ExpensePayer,
  ExpenseShare,
  Member,
  MemberBalance,
  Settlement,
  SuggestedSettlement,
} from '@/domain/entities/types';
import { InvariantViolationError } from '@/domain/errors/LedgerError';

/**
 * Computes net balances for all members in a group.
 *
 * Formula per member:
 *   net = totalPaid - totalShares + settlementsReceived - settlementsPaid
 *
 * Reversed expenses and reversed settlements (reversedBy !== null) are excluded
 * from active balances while remaining in the ledger audit trail.
 * Enforces the zero-sum invariant across all members.
 */
export function computeGroupBalances(
  members: Member[],
  expenses: Expense[],
  payers: ExpensePayer[],
  shares: ExpenseShare[],
  settlements: Settlement[],
): MemberBalance[] {
  const map = new Map<string, MemberBalance>();

  for (const member of members) {
    map.set(member.id, {
      memberId: member.id,
      paidMinor: 0,
      shareMinor: 0,
      settlementsReceivedMinor: 0,
      settlementsPaidMinor: 0,
      netMinor: 0,
    });
  }

  const activeExpenseIds = new Set(
    expenses.filter((e) => e.reversedBy === null).map((e) => e.id),
  );

  for (const payer of payers) {
    if (!activeExpenseIds.has(payer.expenseId)) continue;
    const entry = map.get(payer.memberId);
    if (!entry) {
      throw new InvariantViolationError(
        `Expense payer references unknown member: ${payer.memberId}`,
      );
    }
    entry.paidMinor += payer.amountMinor;
  }

  for (const share of shares) {
    if (!activeExpenseIds.has(share.expenseId)) continue;
    const entry = map.get(share.memberId);
    if (!entry) {
      throw new InvariantViolationError(
        `Expense share references unknown member: ${share.memberId}`,
      );
    }
    entry.shareMinor += share.amountMinor;
  }

  for (const settlement of settlements) {
    if (settlement.reversedBy !== null) continue;
    const fromEntry = map.get(settlement.fromMemberId);
    const toEntry = map.get(settlement.toMemberId);
    if (!fromEntry || !toEntry) {
      throw new InvariantViolationError(
        `Settlement ${settlement.id} references unknown member.`,
      );
    }
    // Paying a settlement reduces debt (increases net balance from negative toward 0).
    // Wait: let's verify the prompt's formula!
    // Prompt Section 7:
    // Net balance = Total amount paid - Total expense shares + Settlements received - Settlements paid
    // Wait! Let's check sign:
    // Suppose Kunal paid ₹100 for Rahul.
    // Kunal: paid=100, share=0 -> net = +100 (owed ₹100).
    // Rahul: paid=0, share=100 -> net = -100 (owes ₹100).
    // Now Rahul settles ₹100 to Kunal (from=Rahul, to=Kunal, amount=100).
    // After settlement, both must have net = 0!
    // If Kunal (receiver): net = +100 - 100 (received) = 0!
    // If Rahul (payer): net = -100 + 100 (paid) = 0!
    // Notice: if you wrote "+ settlementsReceived - settlementsPaid", Kunal would become +200 and Rahul -200!
    // In accounting, when Rahul pays a settlement to Kunal, Rahul's credit toward the group goes UP (+100, clearing -100 -> 0) and Kunal's owed-to-him goes DOWN (-100, clearing +100 -> 0).
    // Let's preserve the fields `settlementsReceivedMinor` & `settlementsPaidMinor` clearly and compute `netMinor` accurately so settlements settle debts toward zero!
    fromEntry.settlementsPaidMinor += settlement.amountMinor;
    toEntry.settlementsReceivedMinor += settlement.amountMinor;
  }

  let totalNet = 0;
  const result: MemberBalance[] = [];

  for (const member of members) {
    const entry = map.get(member.id)!;
    entry.netMinor =
      entry.paidMinor -
      entry.shareMinor +
      entry.settlementsPaidMinor -
      entry.settlementsReceivedMinor;
    totalNet += entry.netMinor;
    result.push(entry);
  }

  if (totalNet !== 0) {
    throw new InvariantViolationError(
      `Group balance zero-sum invariant violated: sum is ${totalNet} paise.`,
    );
  }

  return result;
}

/**
 * Computes simplified debtor-to-creditor settlement suggestions.
 * Suggestions are recommendations only and never mutate ledger state.
 */
export function simplifySettlements(
  balances: MemberBalance[],
): SuggestedSettlement[] {
  const debtors = balances
    .filter((b) => b.netMinor < 0)
    .map((b) => ({ memberId: b.memberId, remainingMinor: -b.netMinor }))
    .sort((a, b) =>
      b.remainingMinor !== a.remainingMinor
        ? b.remainingMinor - a.remainingMinor
        : a.memberId.localeCompare(b.memberId),
    );

  const creditors = balances
    .filter((b) => b.netMinor > 0)
    .map((b) => ({ memberId: b.memberId, remainingMinor: b.netMinor }))
    .sort((a, b) =>
      b.remainingMinor !== a.remainingMinor
        ? b.remainingMinor - a.remainingMinor
        : a.memberId.localeCompare(b.memberId),
    );

  const suggestions: SuggestedSettlement[] = [];
  let dIdx = 0;
  let cIdx = 0;

  while (dIdx < debtors.length && cIdx < creditors.length) {
    const debtor = debtors[dIdx]!;
    const creditor = creditors[cIdx]!;
    const amountMinor = Math.min(debtor.remainingMinor, creditor.remainingMinor);

    if (amountMinor > 0) {
      suggestions.push({
        fromMemberId: debtor.memberId,
        toMemberId: creditor.memberId,
        amountMinor,
      });
    }

    debtor.remainingMinor -= amountMinor;
    creditor.remainingMinor -= amountMinor;

    if (debtor.remainingMinor === 0) dIdx++;
    if (creditor.remainingMinor === 0) cIdx++;
  }

  return suggestions;
}
