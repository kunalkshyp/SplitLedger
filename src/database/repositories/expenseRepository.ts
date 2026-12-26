import { DatabaseAdapter } from '@/database/adapter';
import { getLocalDeviceId } from '@/database/client';
import {
  Expense,
  ExpensePayer,
  ExpenseShare,
  ExpenseWithDetails,
  SplitAllocation,
} from '@/domain/entities/types';
import {
  AlreadyReversedError,
  NotFoundError,
  ValidationError,
} from '@/domain/errors/LedgerError';
import { createExpenseSchema } from '@/domain/validation/schemas';
import { nowISO } from '@/utils/date';
import { generateId } from '@/utils/id';
import {
  assertGroupOwner,
  bumpLedgerVersion,
  ExpensePayerRow,
  ExpenseRow,
  ExpenseShareRow,
  mapExpensePayerRow,
  mapExpenseRow,
  mapExpenseShareRow,
  MemberRow,
} from './shared';

export interface CreateExpenseInput {
  groupId: string;
  description: string;
  totalMinor: number;
  expenseDate: string;
  createdBy: string;
  payers: SplitAllocation[];
  shares: SplitAllocation[];
}

export async function createExpense(
  db: DatabaseAdapter,
  input: CreateExpenseInput,
): Promise<Expense> {
  const parsed = createExpenseSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? 'Invalid expense input');
  }

  const deviceId = await getLocalDeviceId(db);
  const expenseId = generateId();
  const createdAt = nowISO();

  await db.withTransactionAsync(async () => {
    await assertGroupOwner(db, parsed.data.groupId, deviceId);

    const groupMembers = await db.getAllAsync<MemberRow>(
      'SELECT * FROM members WHERE group_id = ?',
      [parsed.data.groupId],
    );
    const memberIds = new Set(groupMembers.map((m) => m.id));

    if (!memberIds.has(parsed.data.createdBy)) {
      throw new ValidationError('Expense creator does not belong to this group.');
    }

    for (const payer of parsed.data.payers) {
      if (!memberIds.has(payer.memberId)) {
        throw new ValidationError('Every payer must belong to the same group.');
      }
    }

    for (const share of parsed.data.shares) {
      if (!memberIds.has(share.memberId)) {
        throw new ValidationError('Every participant must belong to the same group.');
      }
    }

    await db.runAsync(
      `INSERT INTO expenses (id, group_id, description, total_minor, currency, expense_date, created_at, created_by, reversed_by)
       VALUES (?, ?, ?, ?, 'INR', ?, ?, ?, NULL)`,
      [
        expenseId,
        parsed.data.groupId,
        parsed.data.description,
        parsed.data.totalMinor,
        parsed.data.expenseDate,
        createdAt,
        parsed.data.createdBy,
      ],
    );

    for (const payer of parsed.data.payers) {
      await db.runAsync(
        'INSERT INTO expense_payers (expense_id, member_id, amount_minor) VALUES (?, ?, ?)',
        [expenseId, payer.memberId, payer.amountMinor],
      );
    }

    for (const share of parsed.data.shares) {
      await db.runAsync(
        'INSERT INTO expense_shares (expense_id, member_id, amount_minor) VALUES (?, ?, ?)',
        [expenseId, share.memberId, share.amountMinor],
      );
    }

    await bumpLedgerVersion(db, parsed.data.groupId);
  });

  return {
    id: expenseId,
    groupId: parsed.data.groupId,
    description: parsed.data.description,
    totalMinor: parsed.data.totalMinor,
    currency: 'INR',
    expenseDate: parsed.data.expenseDate,
    createdAt,
    createdBy: parsed.data.createdBy,
    reversedBy: null,
  };
}

export async function listGroupExpensesWithDetails(
  db: DatabaseAdapter,
  groupId: string,
): Promise<ExpenseWithDetails[]> {
  const expenseRows = await db.getAllAsync<ExpenseRow>(
    'SELECT * FROM expenses WHERE group_id = ? ORDER BY expense_date DESC, created_at DESC',
    [groupId],
  );
  if (expenseRows.length === 0) {
    return [];
  }

  const payerRows = await db.getAllAsync<ExpensePayerRow>(
    `SELECT ep.* FROM expense_payers ep
     INNER JOIN expenses e ON e.id = ep.expense_id
     WHERE e.group_id = ?`,
    [groupId],
  );
  const shareRows = await db.getAllAsync<ExpenseShareRow>(
    `SELECT es.* FROM expense_shares es
     INNER JOIN expenses e ON e.id = es.expense_id
     WHERE e.group_id = ?`,
    [groupId],
  );

  const payersByExpense = new Map<string, ExpensePayer[]>();
  for (const row of payerRows) {
    const mapped = mapExpensePayerRow(row);
    const list = payersByExpense.get(mapped.expenseId) ?? [];
    list.push(mapped);
    payersByExpense.set(mapped.expenseId, list);
  }

  const sharesByExpense = new Map<string, ExpenseShare[]>();
  for (const row of shareRows) {
    const mapped = mapExpenseShareRow(row);
    const list = sharesByExpense.get(mapped.expenseId) ?? [];
    list.push(mapped);
    sharesByExpense.set(mapped.expenseId, list);
  }

  return expenseRows.map((row) => {
    const expense = mapExpenseRow(row);
    return {
      expense,
      payers: payersByExpense.get(expense.id) ?? [],
      shares: sharesByExpense.get(expense.id) ?? [],
    };
  });
}

export async function reverseExpense(
  db: DatabaseAdapter,
  groupId: string,
  expenseId: string,
): Promise<string> {
  const deviceId = await getLocalDeviceId(db);
  const reversalId = generateId();

  await db.withTransactionAsync(async () => {
    await assertGroupOwner(db, groupId, deviceId);

    const existing = await db.getFirstAsync<ExpenseRow>(
      'SELECT * FROM expenses WHERE id = ? AND group_id = ?',
      [expenseId, groupId],
    );
    if (!existing) {
      throw new NotFoundError('Expense not found in this group.');
    }
    if (existing.reversed_by !== null) {
      throw new AlreadyReversedError('This expense has already been reversed.');
    }

    await db.runAsync('UPDATE expenses SET reversed_by = ? WHERE id = ?', [
      reversalId,
      expenseId,
    ]);
    await bumpLedgerVersion(db, groupId);
  });

  return reversalId;
}
