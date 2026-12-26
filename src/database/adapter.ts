import * as SQLite from 'expo-sqlite';

export type SQLBindValue = string | number | null;

export interface SQLRunResult {
  changes: number;
  lastInsertRowId: number;
}

export interface DatabaseAdapter {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params?: SQLBindValue[]): Promise<SQLRunResult>;
  getFirstAsync<T>(sql: string, params?: SQLBindValue[]): Promise<T | null>;
  getAllAsync<T>(sql: string, params?: SQLBindValue[]): Promise<T[]>;
  withTransactionAsync<T>(fn: () => Promise<T>): Promise<T>;
}

export class ExpoSQLiteAdapter implements DatabaseAdapter {
  private readonly db: SQLite.SQLiteDatabase;

  constructor(db: SQLite.SQLiteDatabase) {
    this.db = db;
  }

  async execAsync(sql: string): Promise<void> {
    await this.db.execAsync(sql);
  }

  async runAsync(sql: string, params: SQLBindValue[] = []): Promise<SQLRunResult> {
    const res = await this.db.runAsync(sql, params);
    return {
      changes: res.changes,
      lastInsertRowId: res.lastInsertRowId,
    };
  }

  async getFirstAsync<T>(sql: string, params: SQLBindValue[] = []): Promise<T | null> {
    const row = await this.db.getFirstAsync<T>(sql, params);
    return row ?? null;
  }

  async getAllAsync<T>(sql: string, params: SQLBindValue[] = []): Promise<T[]> {
    return this.db.getAllAsync<T>(sql, params);
  }

  async withTransactionAsync<T>(fn: () => Promise<T>): Promise<T> {
    let result!: T;
    await this.db.withExclusiveTransactionAsync(async () => {
      result = await fn();
    });
    return result;
  }
}
