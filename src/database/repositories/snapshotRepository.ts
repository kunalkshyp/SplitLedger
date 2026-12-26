import { DatabaseAdapter } from '@/database/adapter';
import { getLocalDeviceId } from '@/database/client';
import { computeGroupBalances } from '@/domain/calculations/balances';
import {
  LedgerSnapshot,
  SNAPSHOT_SCHEMA_VERSION,
} from '@/domain/entities/types';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from '@/domain/errors/LedgerError';
import { ledgerSnapshotSchema } from '@/domain/validation/schemas';
import { nowISO } from '@/utils/date';
import {
  ExpensePayerRow,
  ExpenseRow,
  ExpenseShareRow,
  GroupRow,
  mapExpensePayerRow,
  mapExpenseRow,
  mapExpenseShareRow,
  mapGroupRow,
  mapMemberRow,
  mapSettlementRow,
  MemberRow,
  SettlementRow,
} from './shared';

export async function buildGroupSnapshot(
  db: DatabaseAdapter,
  groupId: string,
): Promise<LedgerSnapshot> {
  const groupRow = await db.getFirstAsync<GroupRow>('SELECT * FROM groups WHERE id = ?', [groupId]);
  if (!groupRow) {
    throw new NotFoundError(`Group ${groupId} not found.`);
  }

  const memberRows = await db.getAllAsync<MemberRow>(
    'SELECT * FROM members WHERE group_id = ? ORDER BY created_at ASC',
    [groupId],
  );
  const expenseRows = await db.getAllAsync<ExpenseRow>(
    'SELECT * FROM expenses WHERE group_id = ? ORDER BY created_at ASC',
    [groupId],
  );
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
  const settlementRows = await db.getAllAsync<SettlementRow>(
    'SELECT * FROM settlements WHERE group_id = ? ORDER BY created_at ASC',
    [groupId],
  );

  const exportedAt = nowISO();
  const group = mapGroupRow(groupRow);
  group.lastExportedAt = exportedAt;

  return {
    schemaVersion: SNAPSHOT_SCHEMA_VERSION,
    exportedAt,
    group,
    members: memberRows.map(mapMemberRow),
    expenses: expenseRows.map(mapExpenseRow),
    expensePayers: payerRows.map(mapExpensePayerRow),
    expenseShares: shareRows.map(mapExpenseShareRow),
    settlements: settlementRows.map(mapSettlementRow),
  };
}

export function parseAndValidateSnapshotJson(rawJson: string): LedgerSnapshot {
  let rawObj: unknown;
  try {
    rawObj = JSON.parse(rawJson);
  } catch {
    throw new ValidationError('Invalid JSON file. Could not parse ledger snapshot.');
  }

  const parsed = ledgerSnapshotSchema.safeParse(rawObj);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    throw new ValidationError(
      firstIssue ? `Invalid ledger snapshot: ${firstIssue.message}` : 'Invalid ledger snapshot.',
    );
  }

  // Verify financial zero-sum invariant before accepting snapshot
  computeGroupBalances(
    parsed.data.members,
    parsed.data.expenses,
    parsed.data.expensePayers,
    parsed.data.expenseShares,
    parsed.data.settlements,
  );

  return parsed.data;
}

export interface ImportSnapshotResult {
  groupId: string;
  groupName: string;
  ledgerVersion: number;
  isReadOnlyMirror: boolean;
}

/**
 * Imports a validated LedgerSnapshot into SQLite atomically.
 * - Rejects stale snapshots (ledgerVersion < existing.ledger_version).
 * - Prevents overwriting a group canonically owned by this device unless restoring an equal/newer backup
 *   explicitly requested as restore (default: block canonical overwrite from external snapshot).
 */
export async function importGroupSnapshot(
  db: DatabaseAdapter,
  rawJson: string,
  options?: { allowOwnerRestore?: boolean },
): Promise<ImportSnapshotResult> {
  const snapshot = parseAndValidateSnapshotJson(rawJson);
  const localDeviceId = await getLocalDeviceId(db);
  const allowOwnerRestore = options?.allowOwnerRestore ?? false;

  await db.withTransactionAsync(async () => {
    const existingRow = await db.getFirstAsync<GroupRow>(
      'SELECT * FROM groups WHERE id = ?',
      [snapshot.group.id],
    );

    if (existingRow) {
      const existing = mapGroupRow(existingRow);

      if (existing.ownerDeviceId === localDeviceId && !allowOwnerRestore) {
        throw new ConflictError(
          'This device is the canonical owner of this group. Cannot overwrite canonical ledger with an external snapshot.',
        );
      }

      if (snapshot.group.ledgerVersion < existing.ledgerVersion) {
        throw new ConflictError(
          `Snapshot is stale (version ${snapshot.group.ledgerVersion} < local version ${existing.ledgerVersion}).`,
        );
      }

      // Cleanly replace read-only mirror contents in the transaction
      await db.runAsync('DELETE FROM groups WHERE id = ?', [snapshot.group.id]);
    }

    await db.runAsync(
      `INSERT INTO groups (id, name, currency, owner_device_id, ledger_version, last_exported_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        snapshot.group.id,
        snapshot.group.name,
        snapshot.group.currency,
        snapshot.group.ownerDeviceId,
        snapshot.group.ledgerVersion,
        snapshot.group.lastExportedAt,
        snapshot.group.createdAt,
        snapshot.group.updatedAt,
      ],
    );

    for (const member of snapshot.members) {
      await db.runAsync(
        `INSERT INTO members (id, group_id, display_name, role, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          member.id,
          member.groupId,
          member.displayName,
          member.role,
          member.status,
          member.createdAt,
        ],
      );
    }

    for (const expense of snapshot.expenses) {
      await db.runAsync(
        `INSERT INTO expenses (id, group_id, description, total_minor, currency, expense_date, created_at, created_by, reversed_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          expense.id,
          expense.groupId,
          expense.description,
          expense.totalMinor,
          expense.currency,
          expense.expenseDate,
          expense.createdAt,
          expense.createdBy,
          expense.reversedBy,
        ],
      );
    }

    for (const payer of snapshot.expensePayers) {
      await db.runAsync(
        `INSERT INTO expense_payers (expense_id, member_id, amount_minor)
         VALUES (?, ?, ?)`,
        [payer.expenseId, payer.memberId, payer.amountMinor],
      );
    }

    for (const share of snapshot.expenseShares) {
      await db.runAsync(
        `INSERT INTO expense_shares (expense_id, member_id, amount_minor)
         VALUES (?, ?, ?)`,
        [share.expenseId, share.memberId, share.amountMinor],
      );
    }

    for (const settlement of snapshot.settlements) {
      await db.runAsync(
        `INSERT INTO settlements (id, group_id, from_member_id, to_member_id, amount_minor, settled_at, created_at, reversed_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          settlement.id,
          settlement.groupId,
          settlement.fromMemberId,
          settlement.toMemberId,
          settlement.amountMinor,
          settlement.settledAt,
          settlement.createdAt,
          settlement.reversedBy,
        ],
      );
    }
  });

  return {
    groupId: snapshot.group.id,
    groupName: snapshot.group.name,
    ledgerVersion: snapshot.group.ledgerVersion,
    isReadOnlyMirror: snapshot.group.ownerDeviceId !== localDeviceId,
  };
}
