import { DatabaseAdapter } from '@/database/adapter';
import { getLocalDeviceId } from '@/database/client';
import { Member } from '@/domain/entities/types';
import { ConflictError, NotFoundError, ValidationError } from '@/domain/errors/LedgerError';
import { addMemberSchema } from '@/domain/validation/schemas';
import { nowISO } from '@/utils/date';
import { generateId } from '@/utils/id';
import { assertGroupOwner, bumpLedgerVersion, mapMemberRow, MemberRow } from './shared';

export async function listGroupMembers(
  db: DatabaseAdapter,
  groupId: string,
  options?: { includeArchived?: boolean },
): Promise<Member[]> {
  const includeArchived = options?.includeArchived ?? true;
  const sql = includeArchived
    ? 'SELECT * FROM members WHERE group_id = ? ORDER BY created_at ASC'
    : "SELECT * FROM members WHERE group_id = ? AND status = 'active' ORDER BY created_at ASC";

  const rows = await db.getAllAsync<MemberRow>(sql, [groupId]);
  return rows.map(mapMemberRow);
}

export async function addMemberToGroup(
  db: DatabaseAdapter,
  groupId: string,
  displayName: string,
): Promise<Member> {
  const parsed = addMemberSchema.safeParse({ groupId, displayName });
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? 'Invalid member name');
  }

  const deviceId = await getLocalDeviceId(db);
  const id = generateId();
  const createdAt = nowISO();

  await db.withTransactionAsync(async () => {
    await assertGroupOwner(db, groupId, deviceId);

    const existing = await db.getFirstAsync<{ id: string }>(
      'SELECT id FROM members WHERE group_id = ? AND LOWER(display_name) = LOWER(?)',
      [groupId, parsed.data.displayName],
    );
    if (existing) {
      throw new ConflictError(`Member "${parsed.data.displayName}" already exists in this group.`);
    }

    await db.runAsync(
      `INSERT INTO members (id, group_id, display_name, role, status, created_at)
       VALUES (?, ?, ?, 'member', 'active', ?)`,
      [id, groupId, parsed.data.displayName, createdAt],
    );

    await bumpLedgerVersion(db, groupId);
  });

  return {
    id,
    groupId,
    displayName: parsed.data.displayName,
    role: 'member',
    status: 'active',
    createdAt,
  };
}

export async function archiveMember(
  db: DatabaseAdapter,
  groupId: string,
  memberId: string,
): Promise<void> {
  const deviceId = await getLocalDeviceId(db);

  await db.withTransactionAsync(async () => {
    await assertGroupOwner(db, groupId, deviceId);

    const row = await db.getFirstAsync<MemberRow>(
      'SELECT * FROM members WHERE id = ? AND group_id = ?',
      [memberId, groupId],
    );
    if (!row) {
      throw new NotFoundError('Member not found in this group.');
    }
    if (row.role === 'owner') {
      throw new ValidationError('The group owner cannot be archived.');
    }
    if (row.status === 'archived') {
      return;
    }

    await db.runAsync("UPDATE members SET status = 'archived' WHERE id = ?", [memberId]);
    await bumpLedgerVersion(db, groupId);
  });
}

export async function restoreMember(
  db: DatabaseAdapter,
  groupId: string,
  memberId: string,
): Promise<void> {
  const deviceId = await getLocalDeviceId(db);

  await db.withTransactionAsync(async () => {
    await assertGroupOwner(db, groupId, deviceId);

    const row = await db.getFirstAsync<MemberRow>(
      'SELECT * FROM members WHERE id = ? AND group_id = ?',
      [memberId, groupId],
    );
    if (!row) {
      throw new NotFoundError('Member not found in this group.');
    }
    if (row.status === 'active') {
      return;
    }

    await db.runAsync("UPDATE members SET status = 'active' WHERE id = ?", [memberId]);
    await bumpLedgerVersion(db, groupId);
  });
}

/**
 * Physical deletion is only allowed if a member has zero financial history.
 * Otherwise callers must archive the member.
 */
export async function removeMemberIfUnused(
  db: DatabaseAdapter,
  groupId: string,
  memberId: string,
): Promise<void> {
  const deviceId = await getLocalDeviceId(db);

  await db.withTransactionAsync(async () => {
    await assertGroupOwner(db, groupId, deviceId);

    const row = await db.getFirstAsync<MemberRow>(
      'SELECT * FROM members WHERE id = ? AND group_id = ?',
      [memberId, groupId],
    );
    if (!row) {
      throw new NotFoundError('Member not found in this group.');
    }
    if (row.role === 'owner') {
      throw new ValidationError('The group owner cannot be removed.');
    }

    const usage = await db.getFirstAsync<{ cnt: number }>(
      `SELECT (
        (SELECT COUNT(*) FROM expense_payers WHERE member_id = ?) +
        (SELECT COUNT(*) FROM expense_shares WHERE member_id = ?) +
        (SELECT COUNT(*) FROM settlements WHERE from_member_id = ? OR to_member_id = ?) +
        (SELECT COUNT(*) FROM expenses WHERE created_by = ?)
      ) AS cnt`,
      [memberId, memberId, memberId, memberId, memberId],
    );

    if ((usage?.cnt ?? 0) > 0) {
      throw new ConflictError(
        'Member has financial history and cannot be removed. Archive them instead.',
      );
    }

    await db.runAsync('DELETE FROM members WHERE id = ?', [memberId]);
    await bumpLedgerVersion(db, groupId);
  });
}
