import { computeGroupBalances, simplifySettlements } from '@/domain/calculations/balances';
import {
  calculateEqualSplit,
  calculateExactSplit,
  calculatePercentageSplit,
  validatePayerAllocations,
} from '@/domain/calculations/splits';
import {
  Expense,
  ExpensePayer,
  ExpenseShare,
  Member,
  Settlement,
} from '@/domain/entities/types';
import { InvariantViolationError, ValidationError } from '@/domain/errors/LedgerError';

const makeMembers = (ids: string[]): Member[] =>
  ids.map((id, i) => ({
    id,
    groupId: 'g1',
    displayName: `Member ${id}`,
    role: i === 0 ? 'owner' : 'member',
    status: 'active',
    createdAt: '2026-01-01T00:00:00.000Z',
  }));

describe('Financial Calculation Engine', () => {
  describe('calculateEqualSplit', () => {
    it('splits evenly when divisible', () => {
      const result = calculateEqualSplit(120000, ['m1', 'm2', 'm3', 'm4']);
      expect(result).toEqual([
        { memberId: 'm1', amountMinor: 30000 },
        { memberId: 'm2', amountMinor: 30000 },
        { memberId: 'm3', amountMinor: 30000 },
        { memberId: 'm4', amountMinor: 30000 },
      ]);
    });

    it('distributes paise remainder deterministically (₹100 / 3)', () => {
      const result = calculateEqualSplit(10000, ['a', 'b', 'c']);
      expect(result).toEqual([
        { memberId: 'a', amountMinor: 3334 },
        { memberId: 'b', amountMinor: 3333 },
        { memberId: 'c', amountMinor: 3333 },
      ]);
      expect(result.reduce((s, r) => s + r.amountMinor, 0)).toBe(10000);
    });

    it('handles single paisa across multiple members', () => {
      const result = calculateEqualSplit(1, ['a', 'b', 'c']);
      expect(result).toEqual([
        { memberId: 'a', amountMinor: 1 },
        { memberId: 'b', amountMinor: 0 },
        { memberId: 'c', amountMinor: 0 },
      ]);
    });

    it('rejects non-positive totals and empty participants', () => {
      expect(() => calculateEqualSplit(0, ['a'])).toThrow(ValidationError);
      expect(() => calculateEqualSplit(-100, ['a'])).toThrow(ValidationError);
      expect(() => calculateEqualSplit(100, [])).toThrow(ValidationError);
      expect(() => calculateEqualSplit(100, ['a', 'a'])).toThrow(ValidationError);
    });
  });

  describe('calculateExactSplit', () => {
    it('accepts exact shares matching total', () => {
      const result = calculateExactSplit(50000, [
        { memberId: 'm1', amountMinor: 30000 },
        { memberId: 'm2', amountMinor: 20000 },
      ]);
      expect(result).toHaveLength(2);
    });

    it('rejects mismatched sums or negative shares', () => {
      expect(() =>
        calculateExactSplit(50000, [
          { memberId: 'm1', amountMinor: 30000 },
          { memberId: 'm2', amountMinor: 19999 },
        ]),
      ).toThrow(ValidationError);

      expect(() =>
        calculateExactSplit(50000, [
          { memberId: 'm1', amountMinor: 60000 },
          { memberId: 'm2', amountMinor: -10000 },
        ]),
      ).toThrow(ValidationError);
    });
  });

  describe('calculatePercentageSplit', () => {
    it('splits by percentage and distributes remainder deterministically', () => {
      const result = calculatePercentageSplit(10000, [
        { memberId: 'm1', percentage: 33.33 },
        { memberId: 'm2', percentage: 33.33 },
        { memberId: 'm3', percentage: 33.34 },
      ]);
      expect(result.reduce((s, r) => s + r.amountMinor, 0)).toBe(10000);
      expect(result).toEqual([
        { memberId: 'm1', amountMinor: 3333 },
        { memberId: 'm2', amountMinor: 3333 },
        { memberId: 'm3', amountMinor: 3334 },
      ]);
    });

    it('handles odd paise with 50/50 percentage split', () => {
      const result = calculatePercentageSplit(101, [
        { memberId: 'm1', percentage: 50 },
        { memberId: 'm2', percentage: 50 },
      ]);
      expect(result).toEqual([
        { memberId: 'm1', amountMinor: 51 },
        { memberId: 'm2', amountMinor: 50 },
      ]);
    });

    it('rejects percentages not totaling 100%', () => {
      expect(() =>
        calculatePercentageSplit(10000, [
          { memberId: 'm1', percentage: 50 },
          { memberId: 'm2', percentage: 49.99 },
        ]),
      ).toThrow(ValidationError);
    });
  });

  describe('validatePayerAllocations', () => {
    it('validates multiple payers summing to total', () => {
      const payers = validatePayerAllocations(10000, [
        { memberId: 'm1', amountMinor: 6000 },
        { memberId: 'm2', amountMinor: 4000 },
      ]);
      expect(payers).toHaveLength(2);
    });

    it('rejects payer sum mismatch or zero payer contribution', () => {
      expect(() =>
        validatePayerAllocations(10000, [
          { memberId: 'm1', amountMinor: 6000 },
          { memberId: 'm2', amountMinor: 3000 },
        ]),
      ).toThrow(ValidationError);

      expect(() =>
        validatePayerAllocations(10000, [
          { memberId: 'm1', amountMinor: 10000 },
          { memberId: 'm2', amountMinor: 0 },
        ]),
      ).toThrow(ValidationError);
    });
  });

  describe('computeGroupBalances & simplifySettlements', () => {
    const members = makeMembers(['kunal', 'rahul', 'arjun', 'aman']);

    const expenses: Expense[] = [
      {
        id: 'e1',
        groupId: 'g1',
        description: 'Electricity bill',
        totalMinor: 120000,
        currency: 'INR',
        expenseDate: '2026-01-10',
        createdAt: '2026-01-10T10:00:00.000Z',
        createdBy: 'kunal',
        reversedBy: null,
      },
      {
        id: 'e2',
        groupId: 'g1',
        description: 'Reversed snack',
        totalMinor: 40000,
        currency: 'INR',
        expenseDate: '2026-01-11',
        createdAt: '2026-01-11T10:00:00.000Z',
        createdBy: 'rahul',
        reversedBy: 'rev-1',
      },
    ];

    const payers: ExpensePayer[] = [
      { expenseId: 'e1', memberId: 'kunal', amountMinor: 120000 },
      { expenseId: 'e2', memberId: 'rahul', amountMinor: 40000 },
    ];

    const shares: ExpenseShare[] = [
      { expenseId: 'e1', memberId: 'kunal', amountMinor: 30000 },
      { expenseId: 'e1', memberId: 'rahul', amountMinor: 30000 },
      { expenseId: 'e1', memberId: 'arjun', amountMinor: 30000 },
      { expenseId: 'e1', memberId: 'aman', amountMinor: 30000 },
      { expenseId: 'e2', memberId: 'kunal', amountMinor: 20000 },
      { expenseId: 'e2', memberId: 'rahul', amountMinor: 20000 },
    ];

    it('computes net balances ignoring reversed expenses and satisfies zero-sum', () => {
      const balances = computeGroupBalances(members, expenses, payers, shares, []);
      expect(balances.find((b) => b.memberId === 'kunal')?.netMinor).toBe(90000);
      expect(balances.find((b) => b.memberId === 'rahul')?.netMinor).toBe(-30000);
      expect(balances.find((b) => b.memberId === 'arjun')?.netMinor).toBe(-30000);
      expect(balances.find((b) => b.memberId === 'aman')?.netMinor).toBe(-30000);
      expect(balances.reduce((s, b) => s + b.netMinor, 0)).toBe(0);
    });

    it('updates balances when a settlement is recorded and restores on reversal', () => {
      const activeSettlement: Settlement = {
        id: 's1',
        groupId: 'g1',
        fromMemberId: 'rahul',
        toMemberId: 'kunal',
        amountMinor: 30000,
        settledAt: '2026-01-12',
        createdAt: '2026-01-12T10:00:00.000Z',
        reversedBy: null,
      };

      const afterSettle = computeGroupBalances(
        members,
        expenses,
        payers,
        shares,
        [activeSettlement],
      );
      expect(afterSettle.find((b) => b.memberId === 'kunal')?.netMinor).toBe(60000);
      expect(afterSettle.find((b) => b.memberId === 'rahul')?.netMinor).toBe(0);
      expect(afterSettle.reduce((s, b) => s + b.netMinor, 0)).toBe(0);

      const reversedSettlement: Settlement = { ...activeSettlement, reversedBy: 'rev-s1' };
      const afterReverse = computeGroupBalances(
        members,
        expenses,
        payers,
        shares,
        [reversedSettlement],
      );
      expect(afterReverse.find((b) => b.memberId === 'kunal')?.netMinor).toBe(90000);
      expect(afterReverse.find((b) => b.memberId === 'rahul')?.netMinor).toBe(-30000);
    });

    it('simplifies settlements greedily without mutating inputs', () => {
      const balances = computeGroupBalances(members, expenses, payers, shares, []);
      const suggestions = simplifySettlements(balances);
      expect(suggestions).toEqual([
        { fromMemberId: 'aman', toMemberId: 'kunal', amountMinor: 30000 },
        { fromMemberId: 'arjun', toMemberId: 'kunal', amountMinor: 30000 },
        { fromMemberId: 'rahul', toMemberId: 'kunal', amountMinor: 30000 },
      ]);
    });

    it('throws InvariantViolationError if shares do not sum to payers', () => {
      const brokenShares: ExpenseShare[] = [
        { expenseId: 'e1', memberId: 'kunal', amountMinor: 30000 },
        { expenseId: 'e1', memberId: 'rahul', amountMinor: 30000 },
      ];
      expect(() =>
        computeGroupBalances(members, [expenses[0]!], [payers[0]!], brokenShares, []),
      ).toThrow(InvariantViolationError);
    });
  });
});
