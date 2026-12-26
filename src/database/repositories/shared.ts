import { DatabaseAdapter } from '@/database/adapter';
import {
  Expense,
  ExpensePayer,
  ExpenseShare,
  Group,
  Member,
  Settlement,
} from '@/domain/entities/types';
import { NotFoundError, ReadOnlyLedgerError } from '@/domain/errors/LedgerError';
import { nowISO } from '@/utils/date';

export interface GroupRow {
  id: string;
  name: string;
  currency: 'INR';
  owner_device_id: string;
  ledger_version: number;
  last_exported_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface MemberRow {
  id: string;
  group_id: string;
  display_name: string;
  role: 'owner' | 'member';
  status: 'active' | 'archived';
  created_at: string;
}

export interface ExpenseRow {
  id: string;
  group_id: string;
  description: string;
  total_minor: number;
  currency: 'INR';
  expense_date: string;
  created_at: string;
  created_by: string;
  reversed_by: string | null;
}

export interface ExpensePayerRow {
  expense_id: string;
  member_id: string;
  amount_minor: number;
}

export interface ExpenseShareRow {
  expense_id: string;
  member_id: string;
  amount_minor: number;
}

export interface SettlementRow {
  id: string;
  group_id: string;
  from_member_id: string;
  to_member_id: string;
  amount_minor: number;
  settled_at: string;
  created_at: string;
  reversed_by: string | null;
}

export function mapGroupRow(row: GroupRow): Group {
  return {
    id: row.id,
    name: row.name,
    currency: row.currency,
    ownerDeviceId: row.owner_device_id,
    ledgerVersion: row.ledger_version,
    lastExportedAt: row.last_exported_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapMemberRow(row: MemberRow): Member {
  return {
    id: row.id,
    groupId: row.group_id,
    displayName: row.display_name,
    role: row.role,
    status: row.status,
    createdAt: row.created_at,
  };
}

export function mapExpenseRow(row: ExpenseRow): Expense {
  return {
    id: row.id,
    groupId: row.group_id,
    description: row.description,
    totalMinor: row.total_minor,
    currency: row.currency,
    expenseDate: row.expense_date,
    createdAt: row.created_at,
    createdBy: row.created_by,
    reversedBy: row.reversed_by,
  };
}

export function mapExpensePayerRow(row: ExpensePayerRow): ExpensePayer {
  return {
    expenseId: row.expense_id,
    memberId: row.member_id,
    amountMinor: row.amount_minor,
  };
}

export function mapExpenseShareRow(row: ExpenseShareRow): ExpenseShare {
  return {
    expenseId: row.expense_id,
    memberId: row.member_id,
    amountMinor: row.amount_minor,
  };
}

export function mapSettlementRow(row: SettlementRow): Settlement {
  return {
    id: row.id,
    groupId: row.group_id,
    fromMemberId: row.from_member_id,
    toMemberId: row.to_member_id,
    amountMinor: row.amount_minor,
    settledAt: row.settled_at,
    createdAt: row.created_at,
    reversedBy: row.reversed_by,
  };
}

/**
 * Verifies the group exists and is canonically owned by localDeviceId.
 */
export async function assertGroupOwner(
  db: DatabaseAdapter,
  groupId: string,
  localDeviceId: string,
): Promise<Group> {
  const row = await db.getFirstAsync<GroupRow>('SELECT * FROM groups WHERE id = ?', [groupId]);
  if (!row) {
    throw new NotFoundError(`Group ${groupId} not found.`);
  }
  const group = mapGroupRow(row);
  if (group.ownerDeviceId !== localDeviceId) {
    throw new ReadOnlyLedgerError();
  }
  return group;
}

/**
 * Increments ledger_version and updated_at inside an active transaction.
 */
export async function bumpLedgerVersion(db: DatabaseAdapter, groupId: string): Promise<void> {
  await db.runAsync(
    'UPDATE groups SET ledger_version = ledger_version + 1, updated_at = ? WHERE id = ?',
    [nowISO(), groupId],
  );
}
