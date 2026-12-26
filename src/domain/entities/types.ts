export type CurrencyCode = 'INR';
export type MemberRole = 'owner' | 'member';
export type MemberStatus = 'active' | 'archived';
export type SplitMethod = 'equal' | 'exact' | 'percentage';

export interface Group {
  id: string;
  name: string;
  currency: CurrencyCode;
  ownerDeviceId: string;
  ledgerVersion: number;
  lastExportedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Member {
  id: string;
  groupId: string;
  displayName: string;
  role: MemberRole;
  status: MemberStatus;
  createdAt: string;
}

export interface Expense {
  id: string;
  groupId: string;
  description: string;
  totalMinor: number;
  currency: CurrencyCode;
  expenseDate: string;
  createdAt: string;
  createdBy: string;
  reversedBy: string | null;
}

export interface ExpensePayer {
  expenseId: string;
  memberId: string;
  amountMinor: number;
}

export interface ExpenseShare {
  expenseId: string;
  memberId: string;
  amountMinor: number;
}

export interface ExpenseWithDetails {
  expense: Expense;
  payers: ExpensePayer[];
  shares: ExpenseShare[];
}

export interface Settlement {
  id: string;
  groupId: string;
  fromMemberId: string;
  toMemberId: string;
  amountMinor: number;
  settledAt: string;
  createdAt: string;
  reversedBy: string | null;
}

export interface SplitAllocation {
  memberId: string;
  amountMinor: number;
}

export interface PercentageEntry {
  memberId: string;
  /** Percentage in [0, 100], up to 2 decimal places (e.g. 33.33). */
  percentage: number;
}

export interface MemberBalance {
  memberId: string;
  paidMinor: number;
  shareMinor: number;
  settlementsReceivedMinor: number;
  settlementsPaidMinor: number;
  /** Positive = owed money; Negative = owes money. */
  netMinor: number;
}

export interface SuggestedSettlement {
  fromMemberId: string;
  toMemberId: string;
  amountMinor: number;
}

export interface GroupSummary {
  group: Group;
  isOwner: boolean;
  activeMemberCount: number;
  totalMemberCount: number;
  totalExpenseMinor: number;
  ownerNetMinor: number;
}

export const SNAPSHOT_SCHEMA_VERSION = 1 as const;

export interface LedgerSnapshot {
  schemaVersion: typeof SNAPSHOT_SCHEMA_VERSION;
  exportedAt: string;
  group: Group;
  members: Member[];
  expenses: Expense[];
  expensePayers: ExpensePayer[];
  expenseShares: ExpenseShare[];
  settlements: Settlement[];
}

export interface GroupInvitePayload {
  type: 'splitledger_invite';
  version: 1;
  groupId: string;
  groupName: string;
  ownerDeviceId: string;
  ledgerVersion: number;
}
