import { DatabaseAdapter } from '@/database/adapter';
import { getLocalDeviceId } from '@/database/client';
import { computeGroupBalances } from '@/domain/calculations/balances';
import { Group, GroupSummary } from '@/domain/entities/types';
import { NotFoundError, ValidationError } from '@/domain/errors/LedgerError';
import { createGroupSchema } from '@/domain/validation/schemas';
import { nowISO } from '@/utils/date';
import { generateId } from '@/utils/id';
import {
  assertGroupOwner,
  bumpLedgerVersion,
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

export interface CreateGroupInput {
  name: string;
  ownerName: string;
  memberNames: string[];
}

export async function createGroup(
  db: DatabaseAdapter,
  input: CreateGroupInput,
): Promise<{ groupId: string; ownerMemberId: string }> {
  const parsed = createGroupSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? 'Invalid group input');
  }

  const deviceId = await getLocalDeviceId(db);
  const now = nowISO();
  const groupId = generateId();
  const ownerMemberId = generateId();

  // Deduplicate member names case-insensitively against owner and each other
  const seenNames = new Set<string>([parsed.data.ownerName.toLowerCase()]);
  const additionalMembers: string[] = [];
  for (const rawName of parsed.data.memberNames) {
    const trimmed = rawName.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seenNames.has(key)) {
      seenNames.add(key);
      additionalMembers.push(trimmed);
    }
  }

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO groups (id, name, currency, owner_device_id, ledger_version, last_exported_at, created_at, updated_at)
       VALUES (?, ?, 'INR', ?, 1, NULL, ?, ?)`,
      [groupId, parsed.data.name, deviceId, now, now],
    );

    await db.runAsync(
      `INSERT INTO members (id, group_id, display_name, role, status, created_at)
       VALUES (?, ?, ?, 'owner', 'active', ?)`,
      [ownerMemberId, groupId, parsed.data.ownerName, now],
    );

    for (const memberName of additionalMembers) {
      await db.runAsync(
        `INSERT INTO members (id, group_id, display_name, role, status, created_at)
         VALUES (?, ?, ?, 'member', 'active', ?)`,
        [generateId(), groupId, memberName, now],
      );
    }
  });

  return { groupId, ownerMemberId };
}

export async function getGroupById(db: DatabaseAdapter, groupId: string): Promise<Group> {
  const row = await db.getFirstAsync<GroupRow>('SELECT * FROM groups WHERE id = ?', [groupId]);
  if (!row) {
    throw new NotFoundError(`Group ${groupId} not found.`);
  }
  return mapGroupRow(row);
}

export async function listGroupSummaries(db: DatabaseAdapter): Promise<GroupSummary[]> {
  const deviceId = await getLocalDeviceId(db);
  const groupRows = await db.getAllAsync<GroupRow>(
    'SELECT * FROM groups ORDER BY updated_at DESC, created_at DESC',
  );

  const summaries: GroupSummary[] = [];
  for (const gRow of groupRows) {
    const group = mapGroupRow(gRow);
    const memberRows = await db.getAllAsync<MemberRow>(
      'SELECT * FROM members WHERE group_id = ? ORDER BY created_at ASC',
      [group.id],
    );
    const expenseRows = await db.getAllAsync<ExpenseRow>(
      'SELECT * FROM expenses WHERE group_id = ?',
      [group.id],
    );
    const payerRows = await db.getAllAsync<ExpensePayerRow>(
      `SELECT ep.* FROM expense_payers ep
       INNER JOIN expenses e ON e.id = ep.expense_id
       WHERE e.group_id = ?`,
      [group.id],
    );
    const shareRows = await db.getAllAsync<ExpenseShareRow>(
      `SELECT es.* FROM expense_shares es
       INNER JOIN expenses e ON e.id = es.expense_id
       WHERE e.group_id = ?`,
      [group.id],
    );
    const settlementRows = await db.getAllAsync<SettlementRow>(
      'SELECT * FROM settlements WHERE group_id = ?',
      [group.id],
    );

    const members = memberRows.map(mapMemberRow);
    const expenses = expenseRows.map(mapExpenseRow);
    const balances = computeGroupBalances(
      members,
      expenses,
      payerRows.map(mapExpensePayerRow),
      shareRows.map(mapExpenseShareRow),
      settlementRows.map(mapSettlementRow),
    );

    const ownerMember = members.find((m) => m.role === 'owner') ?? members[0];
    const ownerBalance = ownerMember
      ? balances.find((b) => b.memberId === ownerMember.id)?.netMinor ?? 0
      : 0;

    const totalExpenseMinor = expenses
      .filter((e) => e.reversedBy === null)
      .reduce((acc, e) => acc + e.totalMinor, 0);

    summaries.push({
      group,
      isOwner: group.ownerDeviceId === deviceId,
      activeMemberCount: members.filter((m) => m.status === 'active').length,
      totalMemberCount: members.length,
      totalExpenseMinor,
      ownerNetMinor: ownerBalance,
    });
  }

  return summaries;
}

export async function updateGroupName(
  db: DatabaseAdapter,
  groupId: string,
  newName: string,
): Promise<void> {
  const trimmed = newName.trim();
  if (!trimmed || trimmed.length > 60) {
    throw new ValidationError('Group name must be between 1 and 60 characters.');
  }

  const deviceId = await getLocalDeviceId(db);
  await db.withTransactionAsync(async () => {
    await assertGroupOwner(db, groupId, deviceId);
    await db.runAsync('UPDATE groups SET name = ? WHERE id = ?', [trimmed, groupId]);
    await bumpLedgerVersion(db, groupId);
  });
}

export async function markGroupExported(db: DatabaseAdapter, groupId: string): Promise<string> {
  const exportedAt = nowISO();
  await db.runAsync('UPDATE groups SET last_exported_at = ? WHERE id = ?', [exportedAt, groupId]);
  return exportedAt;
}
