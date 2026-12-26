import { getLocalDeviceId, setDatabaseAdapterForTests } from '@/database/client';
import {
  createExpense,
  listGroupExpensesWithDetails,
  reverseExpense,
} from '@/database/repositories/expenseRepository';
import {
  createGroup,
  getGroupById,
  listGroupSummaries,
  updateGroupName,
} from '@/database/repositories/groupRepository';
import {
  addMemberToGroup,
  archiveMember,
  listGroupMembers,
  removeMemberIfUnused,
} from '@/database/repositories/memberRepository';
import {
  listGroupSettlements,
  recordSettlement,
  reverseSettlement,
} from '@/database/repositories/settlementRepository';
import {
  AlreadyReversedError,
  ConflictError,
  ReadOnlyLedgerError,
} from '@/domain/errors/LedgerError';
import { createTestDatabase, NodeSQLiteAdapter } from '../fixtures/nodeSqliteAdapter';

describe('SQLite Database & Repositories Integration', () => {
  let db: NodeSQLiteAdapter;

  beforeEach(async () => {
    db = await createTestDatabase();
    setDatabaseAdapterForTests(db);
  });

  afterEach(() => {
    setDatabaseAdapterForTests(null);
    db.close();
  });

  it('runs migrations and persists a stable local device_id', async () => {
    const id1 = await getLocalDeviceId(db);
    const id2 = await getLocalDeviceId(db);
    expect(id1).toBeTruthy();
    expect(id1).toBe(id2);

    const migrations = await db.getAllAsync<{ version: number }>(
      'SELECT version FROM schema_migrations',
    );
    expect(migrations.map((m) => m.version)).toEqual([1]);
  });

  it('creates a group with owner and members, updates name, and increments ledger_version', async () => {
    const { groupId } = await createGroup(db, {
      name: 'Flat 302',
      ownerName: 'Kunal',
      memberNames: ['Rahul', 'Arjun', 'Aman'],
    });

    const group = await getGroupById(db, groupId);
    expect(group.name).toBe('Flat 302');
    expect(group.ledgerVersion).toBe(1);

    const members = await listGroupMembers(db, groupId);
    expect(members.map((m) => m.displayName)).toEqual(['Kunal', 'Rahul', 'Arjun', 'Aman']);
    expect(members[0]?.role).toBe('owner');

    await updateGroupName(db, groupId, 'Flat 302B');
    const updated = await getGroupById(db, groupId);
    expect(updated.name).toBe('Flat 302B');
    expect(updated.ledgerVersion).toBe(2);
  });

  it('persists expenses and settlements transactionally and supports reversals', async () => {
    const { groupId, ownerMemberId } = await createGroup(db, {
      name: 'Goa Trip',
      ownerName: 'Kunal',
      memberNames: ['Rahul'],
    });
    const members = await listGroupMembers(db, groupId);
    const rahulId = members.find((m) => m.displayName === 'Rahul')!.id;

    const expense = await createExpense(db, {
      groupId,
      description: 'Cab',
      totalMinor: 10000,
      expenseDate: '2026-02-01',
      createdBy: ownerMemberId,
      payers: [{ memberId: ownerMemberId, amountMinor: 10000 }],
      shares: [
        { memberId: ownerMemberId, amountMinor: 5000 },
        { memberId: rahulId, amountMinor: 5000 },
      ],
    });

    let summaries = await listGroupSummaries(db);
    expect(summaries[0]?.ownerNetMinor).toBe(5000);
    expect(summaries[0]?.group.ledgerVersion).toBe(2);

    const settlement = await recordSettlement(db, {
      groupId,
      fromMemberId: rahulId,
      toMemberId: ownerMemberId,
      amountMinor: 5000,
      settledAt: '2026-02-02',
    });

    summaries = await listGroupSummaries(db);
    expect(summaries[0]?.ownerNetMinor).toBe(0);
    expect(summaries[0]?.group.ledgerVersion).toBe(3);

    await reverseSettlement(db, groupId, settlement.id);
    await expect(reverseSettlement(db, groupId, settlement.id)).rejects.toThrow(
      AlreadyReversedError,
    );

    summaries = await listGroupSummaries(db);
    expect(summaries[0]?.ownerNetMinor).toBe(5000);

    await reverseExpense(db, groupId, expense.id);
    await expect(reverseExpense(db, groupId, expense.id)).rejects.toThrow(
      AlreadyReversedError,
    );

    const details = await listGroupExpensesWithDetails(db, groupId);
    expect(details[0]?.expense.reversedBy).not.toBeNull();
    const settlements = await listGroupSettlements(db, groupId);
    expect(settlements[0]?.reversedBy).not.toBeNull();
  });

  it('prevents deleting a member with financial history and allows archiving instead', async () => {
    const { groupId, ownerMemberId } = await createGroup(db, {
      name: 'Roomies',
      ownerName: 'Kunal',
      memberNames: ['Rahul'],
    });
    const extra = await addMemberToGroup(db, groupId, 'TempGuest');
    await removeMemberIfUnused(db, groupId, extra.id);

    const members = await listGroupMembers(db, groupId);
    const rahulId = members.find((m) => m.displayName === 'Rahul')!.id;

    await createExpense(db, {
      groupId,
      description: 'Milk',
      totalMinor: 6000,
      expenseDate: '2026-02-03',
      createdBy: ownerMemberId,
      payers: [{ memberId: ownerMemberId, amountMinor: 6000 }],
      shares: [
        { memberId: ownerMemberId, amountMinor: 3000 },
        { memberId: rahulId, amountMinor: 3000 },
      ],
    });

    await expect(removeMemberIfUnused(db, groupId, rahulId)).rejects.toThrow(ConflictError);

    await archiveMember(db, groupId, rahulId);
    const activeOnly = await listGroupMembers(db, groupId, { includeArchived: false });
    expect(activeOnly.map((m) => m.id)).toEqual([ownerMemberId]);
  });

  it('rolls back transaction if expense creation fails mid-flight', async () => {
    const { groupId, ownerMemberId } = await createGroup(db, {
      name: 'Rollback Test',
      ownerName: 'Kunal',
      memberNames: [],
    });

    await expect(
      createExpense(db, {
        groupId,
        description: 'Invalid',
        totalMinor: 1000,
        expenseDate: '2026-02-01',
        createdBy: ownerMemberId,
        payers: [{ memberId: ownerMemberId, amountMinor: 1000 }],
        shares: [{ memberId: 'non-existent-member', amountMinor: 1000 }],
      }),
    ).rejects.toThrow();

    const expenses = await listGroupExpensesWithDetails(db, groupId);
    expect(expenses).toHaveLength(0);
    const group = await getGroupById(db, groupId);
    expect(group.ledgerVersion).toBe(1);
  });

  it('blocks mutations on read-only mirror groups', async () => {
    const now = '2026-02-01T00:00:00.000Z';
    await db.runAsync(
      `INSERT INTO groups (id, name, currency, owner_device_id, ledger_version, last_exported_at, created_at, updated_at)
       VALUES ('g-mirror', 'Mirror Group', 'INR', 'other-device-id', 3, NULL, ?, ?)`,
      [now, now],
    );
    await db.runAsync(
      `INSERT INTO members (id, group_id, display_name, role, status, created_at)
       VALUES ('m-owner', 'g-mirror', 'Owner', 'owner', 'active', ?)`,
      [now],
    );

    await expect(updateGroupName(db, 'g-mirror', 'Hacked')).rejects.toThrow(
      ReadOnlyLedgerError,
    );
    await expect(addMemberToGroup(db, 'g-mirror', 'Bob')).rejects.toThrow(
      ReadOnlyLedgerError,
    );
  });
});
