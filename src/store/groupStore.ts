import { create } from 'zustand';
import { getDatabase, getLocalDeviceId } from '@/database/client';
import {
  createExpense,
  CreateExpenseInput,
  listGroupExpensesWithDetails,
  reverseExpense,
} from '@/database/repositories/expenseRepository';
import {
  createGroup,
  CreateGroupInput,
  getGroupById,
  listGroupSummaries,
  updateGroupName,
} from '@/database/repositories/groupRepository';
import {
  addMemberToGroup,
  archiveMember,
  listGroupMembers,
  removeMemberIfUnused,
  restoreMember,
} from '@/database/repositories/memberRepository';
import {
  listGroupSettlements,
  recordSettlement,
  RecordSettlementInput,
  reverseSettlement,
} from '@/database/repositories/settlementRepository';
import { computeGroupBalances, simplifySettlements } from '@/domain/calculations/balances';
import {
  ExpenseWithDetails,
  Group,
  GroupSummary,
  Member,
  MemberBalance,
  Settlement,
  SuggestedSettlement,
} from '@/domain/entities/types';

export interface GroupDetailState {
  group: Group;
  isOwner: boolean;
  members: Member[];
  expenses: ExpenseWithDetails[];
  settlements: Settlement[];
  balances: MemberBalance[];
  suggestions: SuggestedSettlement[];
  totalExpenseMinor: number;
}

interface GroupStoreState {
  summaries: GroupSummary[];
  loadingSummaries: boolean;
  activeGroup: GroupDetailState | null;
  loadingGroup: boolean;
  error: string | null;

  loadSummaries: () => Promise<void>;
  loadGroupDetail: (groupId: string) => Promise<void>;
  createNewGroup: (input: CreateGroupInput) => Promise<string>;
  renameGroup: (groupId: string, name: string) => Promise<void>;
  addMember: (groupId: string, displayName: string) => Promise<void>;
  archiveGroupMember: (groupId: string, memberId: string) => Promise<void>;
  restoreGroupMember: (groupId: string, memberId: string) => Promise<void>;
  removeGroupMember: (groupId: string, memberId: string) => Promise<void>;
  addExpense: (input: CreateExpenseInput) => Promise<void>;
  reverseGroupExpense: (groupId: string, expenseId: string) => Promise<void>;
  addSettlement: (input: RecordSettlementInput) => Promise<void>;
  reverseGroupSettlement: (groupId: string, settlementId: string) => Promise<void>;
}

export const useGroupStore = create<GroupStoreState>((set, get) => ({
  summaries: [],
  loadingSummaries: false,
  activeGroup: null,
  loadingGroup: false,
  error: null,

  loadSummaries: async () => {
    set({ loadingSummaries: true, error: null });
    try {
      const db = await getDatabase();
      const summaries = await listGroupSummaries(db);
      set({ summaries, loadingSummaries: false });
    } catch (err) {
      set({
        loadingSummaries: false,
        error: err instanceof Error ? err.message : 'Failed to load groups',
      });
    }
  },

  loadGroupDetail: async (groupId: string) => {
    set({ loadingGroup: true, error: null });
    try {
      const db = await getDatabase();
      const deviceId = await getLocalDeviceId(db);
      const group = await getGroupById(db, groupId);
      const members = await listGroupMembers(db, groupId, { includeArchived: true });
      const expenses = await listGroupExpensesWithDetails(db, groupId);
      const settlements = await listGroupSettlements(db, groupId);

      const flatExpenses = expenses.map((e) => e.expense);
      const flatPayers = expenses.flatMap((e) => e.payers);
      const flatShares = expenses.flatMap((e) => e.shares);

      const balances = computeGroupBalances(
        members,
        flatExpenses,
        flatPayers,
        flatShares,
        settlements,
      );
      const suggestions = simplifySettlements(balances);
      const totalExpenseMinor = flatExpenses
        .filter((e) => e.reversedBy === null)
        .reduce((acc, e) => acc + e.totalMinor, 0);

      set({
        activeGroup: {
          group,
          isOwner: group.ownerDeviceId === deviceId,
          members,
          expenses,
          settlements,
          balances,
          suggestions,
          totalExpenseMinor,
        },
        loadingGroup: false,
      });
    } catch (err) {
      set({
        loadingGroup: false,
        error: err instanceof Error ? err.message : 'Failed to load group details',
      });
    }
  },

  createNewGroup: async (input) => {
    const db = await getDatabase();
    const { groupId } = await createGroup(db, input);
    await get().loadSummaries();
    return groupId;
  },

  renameGroup: async (groupId, name) => {
    const db = await getDatabase();
    await updateGroupName(db, groupId, name);
    await Promise.all([get().loadGroupDetail(groupId), get().loadSummaries()]);
  },

  addMember: async (groupId, displayName) => {
    const db = await getDatabase();
    await addMemberToGroup(db, groupId, displayName);
    await Promise.all([get().loadGroupDetail(groupId), get().loadSummaries()]);
  },

  archiveGroupMember: async (groupId, memberId) => {
    const db = await getDatabase();
    await archiveMember(db, groupId, memberId);
    await Promise.all([get().loadGroupDetail(groupId), get().loadSummaries()]);
  },

  restoreGroupMember: async (groupId, memberId) => {
    const db = await getDatabase();
    await restoreMember(db, groupId, memberId);
    await Promise.all([get().loadGroupDetail(groupId), get().loadSummaries()]);
  },

  removeGroupMember: async (groupId, memberId) => {
    const db = await getDatabase();
    await removeMemberIfUnused(db, groupId, memberId);
    await Promise.all([get().loadGroupDetail(groupId), get().loadSummaries()]);
  },

  addExpense: async (input) => {
    const db = await getDatabase();
    await createExpense(db, input);
    await Promise.all([get().loadGroupDetail(input.groupId), get().loadSummaries()]);
  },

  reverseGroupExpense: async (groupId, expenseId) => {
    const db = await getDatabase();
    await reverseExpense(db, groupId, expenseId);
    await Promise.all([get().loadGroupDetail(groupId), get().loadSummaries()]);
  },

  addSettlement: async (input) => {
    const db = await getDatabase();
    await recordSettlement(db, input);
    await Promise.all([get().loadGroupDetail(input.groupId), get().loadSummaries()]);
  },

  reverseGroupSettlement: async (groupId, settlementId) => {
    const db = await getDatabase();
    await reverseSettlement(db, groupId, settlementId);
    await Promise.all([get().loadGroupDetail(groupId), get().loadSummaries()]);
  },
}));
