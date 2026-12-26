import { setDatabaseAdapterForTests } from '@/database/client';
import { createExpense } from '@/database/repositories/expenseRepository';
import { createGroup, listGroupSummaries } from '@/database/repositories/groupRepository';
import { listGroupMembers } from '@/database/repositories/memberRepository';
import {
  buildGroupSnapshot,
  importGroupSnapshot,
  parseAndValidateSnapshotJson,
} from '@/database/repositories/snapshotRepository';
import { ConflictError, ValidationError } from '@/domain/errors/LedgerError';
import { createTestDatabase, NodeSQLiteAdapter } from '../fixtures/nodeSqliteAdapter';

describe('Ledger Snapshot Export & Import', () => {
  let ownerDb: NodeSQLiteAdapter;
  let recipientDb: NodeSQLiteAdapter;

  beforeEach(async () => {
    ownerDb = await createTestDatabase();
    recipientDb = await createTestDatabase();
  });

  afterEach(() => {
    setDatabaseAdapterForTests(null);
    ownerDb.close();
    recipientDb.close();
  });

  it('exports a valid snapshot and imports it as a read-only mirror on another device', async () => {
    setDatabaseAdapterForTests(ownerDb);
    const { groupId, ownerMemberId } = await createGroup(ownerDb, {
      name: 'Flat 302',
      ownerName: 'Kunal',
      memberNames: ['Rahul'],
    });
    const members = await listGroupMembers(ownerDb, groupId);
    const rahulId = members.find((m) => m.displayName === 'Rahul')!.id;

    await createExpense(ownerDb, {
      groupId,
      description: 'WiFi',
      totalMinor: 80000,
      expenseDate: '2026-02-05',
      createdBy: ownerMemberId,
      payers: [{ memberId: ownerMemberId, amountMinor: 80000 }],
      shares: [
        { memberId: ownerMemberId, amountMinor: 40000 },
        { memberId: rahulId, amountMinor: 40000 },
      ],
    });

    const snapshot = await buildGroupSnapshot(ownerDb, groupId);
    const rawJson = JSON.stringify(snapshot);

    setDatabaseAdapterForTests(recipientDb);
    const result = await importGroupSnapshot(recipientDb, rawJson);
    expect(result.isReadOnlyMirror).toBe(true);
    expect(result.ledgerVersion).toBe(2);

    const summaries = await listGroupSummaries(recipientDb);
    expect(summaries).toHaveLength(1);
    expect(summaries[0]?.isOwner).toBe(false);
    expect(summaries[0]?.ownerNetMinor).toBe(40000);
  });

  it('rejects invalid JSON, unsupported schema versions, duplicate IDs, and broken totals', async () => {
    expect(() => parseAndValidateSnapshotJson('{not-json')).toThrow(ValidationError);

    setDatabaseAdapterForTests(ownerDb);
    const { groupId, ownerMemberId } = await createGroup(ownerDb, {
      name: 'Test',
      ownerName: 'Kunal',
      memberNames: ['Rahul'],
    });
    const members = await listGroupMembers(ownerDb, groupId);
    const rahulId = members.find((m) => m.displayName === 'Rahul')!.id;

    await createExpense(ownerDb, {
      groupId,
      description: 'Dinner',
      totalMinor: 20000,
      expenseDate: '2026-02-05',
      createdBy: ownerMemberId,
      payers: [{ memberId: ownerMemberId, amountMinor: 20000 }],
      shares: [
        { memberId: ownerMemberId, amountMinor: 10000 },
        { memberId: rahulId, amountMinor: 10000 },
      ],
    });

    const valid = await buildGroupSnapshot(ownerDb, groupId);

    // Unsupported schema
    const badSchema = { ...valid, schemaVersion: 99 };
    expect(() => parseAndValidateSnapshotJson(JSON.stringify(badSchema))).toThrow(
      ValidationError,
    );

    // Duplicate member ID
    const dupMember = { ...valid, members: [...valid.members, valid.members[0]!] };
    expect(() => parseAndValidateSnapshotJson(JSON.stringify(dupMember))).toThrow(
      ValidationError,
    );

    // Broken payer allocation
    const badPayer = {
      ...valid,
      expensePayers: [{ ...valid.expensePayers[0]!, amountMinor: 19999 }],
    };
    expect(() => parseAndValidateSnapshotJson(JSON.stringify(badPayer))).toThrow(
      ValidationError,
    );

    // Broken share allocation
    const badShare = {
      ...valid,
      expenseShares: [
        valid.expenseShares[0]!,
        { ...valid.expenseShares[1]!, amountMinor: 5000 },
      ],
    };
    expect(() => parseAndValidateSnapshotJson(JSON.stringify(badShare))).toThrow(
      ValidationError,
    );
  });

  it('rejects stale ledger versions and prevents silent overwrite of canonical owner ledger', async () => {
    setDatabaseAdapterForTests(ownerDb);
    const { groupId, ownerMemberId } = await createGroup(ownerDb, {
      name: 'Canonical',
      ownerName: 'Kunal',
      memberNames: ['Rahul'],
    });
    const v1Snapshot = await buildGroupSnapshot(ownerDb, groupId);

    // Owner cannot silently overwrite own canonical ledger
    await expect(
      importGroupSnapshot(ownerDb, JSON.stringify(v1Snapshot)),
    ).rejects.toThrow(ConflictError);

    // Advance owner ledger to v2
    const members = await listGroupMembers(ownerDb, groupId);
    const rahulId = members.find((m) => m.displayName === 'Rahul')!.id;
    await createExpense(ownerDb, {
      groupId,
      description: 'Tea',
      totalMinor: 2000,
      expenseDate: '2026-02-06',
      createdBy: ownerMemberId,
      payers: [{ memberId: ownerMemberId, amountMinor: 2000 }],
      shares: [
        { memberId: ownerMemberId, amountMinor: 1000 },
        { memberId: rahulId, amountMinor: 1000 },
      ],
    });
    const v2Snapshot = await buildGroupSnapshot(ownerDb, groupId);

    // Recipient imports v2 first, then tries to import stale v1
    setDatabaseAdapterForTests(recipientDb);
    await importGroupSnapshot(recipientDb, JSON.stringify(v2Snapshot));
    await expect(
      importGroupSnapshot(recipientDb, JSON.stringify(v1Snapshot)),
    ).rejects.toThrow(ConflictError);
  });
});
