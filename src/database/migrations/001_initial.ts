import { DatabaseAdapter } from '@/database/adapter';

export interface Migration {
  version: number;
  name: string;
  up(db: DatabaseAdapter): Promise<void>;
}

export const migration001Initial: Migration = {
  version: 1,
  name: '001_initial_schema',
  async up(db: DatabaseAdapter): Promise<void> {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS app_meta (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS groups (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        currency TEXT NOT NULL CHECK (currency = 'INR'),
        owner_device_id TEXT NOT NULL,
        ledger_version INTEGER NOT NULL DEFAULT 1 CHECK (ledger_version >= 1),
        last_exported_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS members (
        id TEXT PRIMARY KEY NOT NULL,
        group_id TEXT NOT NULL,
        display_name TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('owner', 'member')),
        status TEXT NOT NULL CHECK (status IN ('active', 'archived')),
        created_at TEXT NOT NULL,
        FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS expenses (
        id TEXT PRIMARY KEY NOT NULL,
        group_id TEXT NOT NULL,
        description TEXT NOT NULL,
        total_minor INTEGER NOT NULL CHECK (total_minor > 0),
        currency TEXT NOT NULL CHECK (currency = 'INR'),
        expense_date TEXT NOT NULL,
        created_at TEXT NOT NULL,
        created_by TEXT NOT NULL,
        reversed_by TEXT,
        FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
        FOREIGN KEY (created_by) REFERENCES members(id)
      );

      CREATE TABLE IF NOT EXISTS expense_payers (
        expense_id TEXT NOT NULL,
        member_id TEXT NOT NULL,
        amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
        PRIMARY KEY (expense_id, member_id),
        FOREIGN KEY (expense_id) REFERENCES expenses(id) ON DELETE CASCADE,
        FOREIGN KEY (member_id) REFERENCES members(id)
      );

      CREATE TABLE IF NOT EXISTS expense_shares (
        expense_id TEXT NOT NULL,
        member_id TEXT NOT NULL,
        amount_minor INTEGER NOT NULL CHECK (amount_minor >= 0),
        PRIMARY KEY (expense_id, member_id),
        FOREIGN KEY (expense_id) REFERENCES expenses(id) ON DELETE CASCADE,
        FOREIGN KEY (member_id) REFERENCES members(id)
      );

      CREATE TABLE IF NOT EXISTS settlements (
        id TEXT PRIMARY KEY NOT NULL,
        group_id TEXT NOT NULL,
        from_member_id TEXT NOT NULL,
        to_member_id TEXT NOT NULL,
        amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
        settled_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        reversed_by TEXT,
        CHECK (from_member_id <> to_member_id),
        FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
        FOREIGN KEY (from_member_id) REFERENCES members(id),
        FOREIGN KEY (to_member_id) REFERENCES members(id)
      );

      CREATE INDEX IF NOT EXISTS idx_members_group_id ON members(group_id);
      CREATE INDEX IF NOT EXISTS idx_expenses_group_date ON expenses(group_id, expense_date DESC, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_expense_payers_member ON expense_payers(member_id);
      CREATE INDEX IF NOT EXISTS idx_expense_shares_member ON expense_shares(member_id);
      CREATE INDEX IF NOT EXISTS idx_settlements_group_date ON settlements(group_id, settled_at DESC, created_at DESC);
    `);
  },
};
