import { z } from 'zod';
import { SNAPSHOT_SCHEMA_VERSION } from '@/domain/entities/types';

const nonEmptyTrimmed = z.string().trim().min(1, 'Required');
const positiveInt = z.number().int().positive();
const nonNegativeInt = z.number().int().min(0);

export const createGroupSchema = z.object({
  name: z.string().trim().min(1, 'Group name is required').max(60, 'Group name is too long'),
  ownerName: z.string().trim().min(1, 'Your name is required').max(40, 'Name is too long'),
  memberNames: z
    .array(z.string().trim().min(1, 'Member name cannot be empty').max(40, 'Name is too long'))
    .default([]),
});

export const addMemberSchema = z.object({
  groupId: nonEmptyTrimmed,
  displayName: z.string().trim().min(1, 'Member name is required').max(40, 'Name is too long'),
});

export const allocationSchema = z.object({
  memberId: nonEmptyTrimmed,
  amountMinor: nonNegativeInt,
});

export const createExpenseSchema = z
  .object({
    groupId: nonEmptyTrimmed,
    description: z.string().trim().min(1, 'Description is required').max(100, 'Description is too long'),
    totalMinor: positiveInt,
    expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}/, 'Invalid date format'),
    createdBy: nonEmptyTrimmed,
    payers: z
      .array(
        z.object({
          memberId: nonEmptyTrimmed,
          amountMinor: positiveInt,
        }),
      )
      .min(1, 'At least one payer is required'),
    shares: z.array(allocationSchema).min(1, 'At least one participant is required'),
  })
  .superRefine((data, ctx) => {
    const payerSum = data.payers.reduce((acc, p) => acc + p.amountMinor, 0);
    if (payerSum !== data.totalMinor) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Payer contributions must equal total expense.',
        path: ['payers'],
      });
    }

    const shareSum = data.shares.reduce((acc, s) => acc + s.amountMinor, 0);
    if (shareSum !== data.totalMinor) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Expense shares must equal total expense.',
        path: ['shares'],
      });
    }
  });

export const recordSettlementSchema = z
  .object({
    groupId: nonEmptyTrimmed,
    fromMemberId: nonEmptyTrimmed,
    toMemberId: nonEmptyTrimmed,
    amountMinor: positiveInt,
    settledAt: z.string().regex(/^\d{4}-\d{2}-\d{2}/, 'Invalid date format'),
  })
  .refine((d) => d.fromMemberId !== d.toMemberId, {
    message: 'Payer and receiver must be different members.',
    path: ['toMemberId'],
  });

export const groupInvitePayloadSchema = z.object({
  type: z.literal('splitledger_invite'),
  version: z.literal(1),
  groupId: nonEmptyTrimmed,
  groupName: nonEmptyTrimmed,
  ownerDeviceId: nonEmptyTrimmed,
  ledgerVersion: positiveInt,
});

export const ledgerSnapshotSchema = z
  .object({
    schemaVersion: z.literal(SNAPSHOT_SCHEMA_VERSION),
    exportedAt: nonEmptyTrimmed,
    group: z.object({
      id: nonEmptyTrimmed,
      name: nonEmptyTrimmed,
      currency: z.literal('INR'),
      ownerDeviceId: nonEmptyTrimmed,
      ledgerVersion: positiveInt,
      lastExportedAt: z.string().nullable(),
      createdAt: nonEmptyTrimmed,
      updatedAt: nonEmptyTrimmed,
    }),
    members: z.array(
      z.object({
        id: nonEmptyTrimmed,
        groupId: nonEmptyTrimmed,
        displayName: nonEmptyTrimmed,
        role: z.enum(['owner', 'member']),
        status: z.enum(['active', 'archived']),
        createdAt: nonEmptyTrimmed,
      }),
    ),
    expenses: z.array(
      z.object({
        id: nonEmptyTrimmed,
        groupId: nonEmptyTrimmed,
        description: nonEmptyTrimmed,
        totalMinor: positiveInt,
        currency: z.literal('INR'),
        expenseDate: nonEmptyTrimmed,
        createdAt: nonEmptyTrimmed,
        createdBy: nonEmptyTrimmed,
        reversedBy: z.string().nullable(),
      }),
    ),
    expensePayers: z.array(
      z.object({
        expenseId: nonEmptyTrimmed,
        memberId: nonEmptyTrimmed,
        amountMinor: positiveInt,
      }),
    ),
    expenseShares: z.array(
      z.object({
        expenseId: nonEmptyTrimmed,
        memberId: nonEmptyTrimmed,
        amountMinor: nonNegativeInt,
      }),
    ),
    settlements: z.array(
      z.object({
        id: nonEmptyTrimmed,
        groupId: nonEmptyTrimmed,
        fromMemberId: nonEmptyTrimmed,
        toMemberId: nonEmptyTrimmed,
        amountMinor: positiveInt,
        settledAt: nonEmptyTrimmed,
        createdAt: nonEmptyTrimmed,
        reversedBy: z.string().nullable(),
      }),
    ),
  })
  .superRefine((snapshot, ctx) => {
    const groupId = snapshot.group.id;

    // Check unique member IDs & group membership
    const memberIds = new Set<string>();
    for (const m of snapshot.members) {
      if (m.groupId !== groupId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Member ${m.id} belongs to a different group.`,
          path: ['members'],
        });
      }
      if (memberIds.has(m.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate member ID: ${m.id}`,
          path: ['members'],
        });
      }
      memberIds.add(m.id);
    }

    // Check unique expense IDs & group membership
    const expenseMap = new Map<string, number>();
    for (const e of snapshot.expenses) {
      if (e.groupId !== groupId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Expense ${e.id} belongs to a different group.`,
          path: ['expenses'],
        });
      }
      if (expenseMap.has(e.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate expense ID: ${e.id}`,
          path: ['expenses'],
        });
      }
      if (!memberIds.has(e.createdBy)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Expense ${e.id} createdBy references unknown member ${e.createdBy}.`,
          path: ['expenses'],
        });
      }
      expenseMap.set(e.id, e.totalMinor);
    }

    // Validate payer allocations per expense
    const payerSums = new Map<string, number>();
    const payerKeys = new Set<string>();
    for (const p of snapshot.expensePayers) {
      if (!expenseMap.has(p.expenseId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Expense payer references unknown expense ${p.expenseId}.`,
          path: ['expensePayers'],
        });
      }
      if (!memberIds.has(p.memberId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Expense payer references unknown member ${p.memberId}.`,
          path: ['expensePayers'],
        });
      }
      const key = `${p.expenseId}:${p.memberId}`;
      if (payerKeys.has(key)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate payer allocation for ${key}.`,
          path: ['expensePayers'],
        });
      }
      payerKeys.add(key);
      payerSums.set(p.expenseId, (payerSums.get(p.expenseId) ?? 0) + p.amountMinor);
    }

    // Validate share allocations per expense
    const shareSums = new Map<string, number>();
    const shareKeys = new Set<string>();
    for (const s of snapshot.expenseShares) {
      if (!expenseMap.has(s.expenseId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Expense share references unknown expense ${s.expenseId}.`,
          path: ['expenseShares'],
        });
      }
      if (!memberIds.has(s.memberId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Expense share references unknown member ${s.memberId}.`,
          path: ['expenseShares'],
        });
      }
      const key = `${s.expenseId}:${s.memberId}`;
      if (shareKeys.has(key)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate share allocation for ${key}.`,
          path: ['expenseShares'],
        });
      }
      shareKeys.add(key);
      shareSums.set(s.expenseId, (shareSums.get(s.expenseId) ?? 0) + s.amountMinor);
    }

    for (const [expenseId, totalMinor] of expenseMap.entries()) {
      if ((payerSums.get(expenseId) ?? 0) !== totalMinor) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Payer total mismatch for expense ${expenseId}.`,
          path: ['expensePayers'],
        });
      }
      if ((shareSums.get(expenseId) ?? 0) !== totalMinor) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Share total mismatch for expense ${expenseId}.`,
          path: ['expenseShares'],
        });
      }
    }

    // Validate settlements
    const settlementIds = new Set<string>();
    for (const st of snapshot.settlements) {
      if (st.groupId !== groupId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Settlement ${st.id} belongs to a different group.`,
          path: ['settlements'],
        });
      }
      if (settlementIds.has(st.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Duplicate settlement ID: ${st.id}`,
          path: ['settlements'],
        });
      }
      settlementIds.add(st.id);
      if (!memberIds.has(st.fromMemberId) || !memberIds.has(st.toMemberId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Settlement ${st.id} references unknown member.`,
          path: ['settlements'],
        });
      }
      if (st.fromMemberId === st.toMemberId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Settlement ${st.id} cannot have same payer and receiver.`,
          path: ['settlements'],
        });
      }
    }
  });
