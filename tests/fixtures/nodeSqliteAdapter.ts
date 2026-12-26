import { DatabaseSync } from 'node:sqlite';
import { DatabaseAdapter, SQLBindValue, SQLRunResult } from '@/database/adapter';
import { runMigrations } from '@/database/migrations';

export class NodeSQLiteAdapter implements DatabaseAdapter {
  private readonly db: DatabaseSync;
  private inTx = false;

  constructor(filename = ':memory:') {
    this.db = new DatabaseSync(filename);
  }

  async execAsync(sql: string): Promise<void> {
    this.db.exec(sql);
  }

  async runAsync(sql: string, params: SQLBindValue[] = []): Promise<SQLRunResult> {
    const stmt = this.db.prepare(sql);
    const res = stmt.run(...params);
    return {
      changes: Number(res.changes),
      lastInsertRowId: Number(res.lastInsertRowid),
    };
  }

  async getFirstAsync<T>(sql: string, params: SQLBindValue[] = []): Promise<T | null> {
    const stmt = this.db.prepare(sql);
    const row = stmt.get(...params) as T | undefined;
    return row ?? null;
  }

  async getAllAsync<T>(sql: string, params: SQLBindValue[] = []): Promise<T[]> {
    const stmt = this.db.prepare(sql);
    return stmt.all(...params) as T[];
  }

  async withTransactionAsync<T>(fn: () => Promise<T>): Promise<T> {
    if (this.inTx) {
      return fn();
    }
    this.inTx = true;
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = await fn();
      this.db.exec('COMMIT');
      return result;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    } finally {
      this.inTx = false;
    }
  }

  close(): void {
    this.db.close();
  }
}

export async function createTestDatabase(): Promise<NodeSQLiteAdapter> {
  const adapter = new NodeSQLiteAdapter(':memory:');
  await runMigrations(adapter);
  return adapter;
}
