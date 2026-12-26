import * as SQLite from 'expo-sqlite';
import { DatabaseAdapter, ExpoSQLiteAdapter } from '@/database/adapter';
import { runMigrations } from '@/database/migrations';
import { generateId } from '@/utils/id';

const DB_NAME = 'splitledger.db';

let dbPromise: Promise<DatabaseAdapter> | null = null;
let overrideAdapter: DatabaseAdapter | null = null;

/**
 * Allows tests to inject an in-memory or Node SQLite adapter.
 */
export function setDatabaseAdapterForTests(adapter: DatabaseAdapter | null): void {
  overrideAdapter = adapter;
  dbPromise = null;
}

export async function getDatabase(): Promise<DatabaseAdapter> {
  if (overrideAdapter) {
    return overrideAdapter;
  }

  if (!dbPromise) {
    dbPromise = (async () => {
      const rawDb = await SQLite.openDatabaseAsync(DB_NAME);
      const adapter = new ExpoSQLiteAdapter(rawDb);
      await runMigrations(adapter);
      return adapter;
    })();
  }

  return dbPromise;
}

export async function getLocalDeviceId(dbArg?: DatabaseAdapter): Promise<string> {
  const db = dbArg ?? (await getDatabase());
  const existing = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    ['device_id'],
  );

  if (existing?.value) {
    return existing.value;
  }

  const newDeviceId = generateId();
  await db.runAsync(
    'INSERT OR IGNORE INTO app_meta (key, value) VALUES (?, ?)',
    ['device_id', newDeviceId],
  );

  const confirmed = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_meta WHERE key = ?',
    ['device_id'],
  );

  if (!confirmed?.value) {
    throw new Error('Failed to persist local device_id');
  }

  return confirmed.value;
}
