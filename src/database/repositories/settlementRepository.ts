import { DatabaseAdapter } from '@/database/adapter';
import { getLocalDeviceId } from '@/database/client';
import { Settlement } from '@/domain/entities/types';
import {
  AlreadyReversedError,
  NotFoundError,
  ValidationError,
} from '@/domain/errors/LedgerError';
import { recordSettlementSchema } from '@/domain/validation/schemas';
import { nowISO } from '@/utils/date';
import { generateId } from '@/utils/id';
import {
  assertGroupOwner,
  bumpLedgerVersion,
  mapSettlementRow,
  MemberRow,
  SettlementRow,
} from './shared';

export interface RecordSettlementInput {
  groupId: string;
  fromMemberId: string;
  toMemberId: string;
  amountMinor: number;
  settledAt: string;
}

export async function recordSettlement(
  db: DatabaseAdapter,
  input: RecordSettlementInput,
): Promise<Settlement> {
  const parsed = recordSettlementSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues[0]?.message ?? 'Invalid settlement input');
  }

  const deviceId = await getLocalDeviceId(db);
  const id = generateId();
  const createdAt = nowISO();

  await db.withTransactionAsync(async () => {
    await assertGroupOwner(db, parsed.data.groupId, deviceId);

    const groupMembers = await db.getAllAsync<MemberRow>(
      'SELECT * FROM members WHERE group_id = ?',
      [parsed.data.groupId],
    );
    const memberIds = new Set(groupMembers.map((m) => m.id));

    if (!memberIds.has(parsed.data.fromMemberId) || !memberIds.has(parsed.data.toMemberId)) {
      throw new ValidationError('Both members must belong to the same group.');
    }

    await db.runAsync(
      `INSERT INTO settlements (id, group_id, from_member_id, to_member_id, amount_minor, settled_at, created_at, reversed_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, NULL)`,
      [
        id,
        parsed.data.groupId,
        parsed.data.fromMemberId,
        parsed.data.toMemberId,
        parsed.data.amountMinor,
        parsed.data.settledAt,
        createdAt,
      ],
    );

    await bumpLedgerVersion(db, parsed.data.groupId);
  });

  return {
    id,
    groupId: parsed.data.groupId,
    fromMemberId: parsed.data.fromMemberId,
    toMemberId: parsed.data.toMemberId,
    amountMinor: parsed.data.amountMinor,
    settledAt: parsed.data.settledAt,
    createdAt,
    reversedBy: null,
  };
}

export async function listGroupSettlements(
  db: DatabaseAdapter,
  groupId: string,
): Promise<Settlement[]> {
  const rows = await db.getAllAsync<SettlementRow>(
    'SELECT * FROM settlements WHERE group_id = ? ORDER BY settled_at DESC, created_at DESC',
    [groupId],
  );
  return rows.map(mapSettlementRow);
}

export async function reverseSettlement(
  db: DatabaseAdapter,
  groupId: string,
  settlementId: string,
): Promise<string> {
  const deviceId = await getLocalDeviceId(db);
  const reversalId = generateId();

  await db.withTransactionAsync(async () => {
    await assertGroupOwner(db, groupId, deviceId);

    const existing = await db.getFirstAsync<SettlementRow>(
      'SELECT * FROM settlements WHERE id = ? AND group_id = ?',
      [settlementId, groupId],
    );
    if (!existing) {
      throw new NotFoundError('Settlement not found in this group.');
    }
    if (existing.reversed_by !== null) {
      throw new AlreadyReversedError('This settlement has already been reversed.');
    }

    await db.runAsync('UPDATE settlements SET reversed_by = ? WHERE id = ?', [
      reversalId,
      settlementId,
    ]);
    await bumpLedgerVersion(db, groupId);
  });

  return reversalId;
}
