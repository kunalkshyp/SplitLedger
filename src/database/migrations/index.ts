import { DatabaseAdapter } from '@/database/adapter';
import { nowISO } from '@/utils/date';
import { Migration, migration001Initial } from './001_initial';

export const ALL_MIGRATIONS: Migration[] = [migration001Initial];

export async function runMigrations(db: DatabaseAdapter): Promise<void> {
  await db.execAsync(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const appliedRows = await db.getAllAsync<{ version: number }>(
    'SELECT version FROM schema_migrations ORDER BY version ASC',
  );
  const applied = new Set(appliedRows.map((r) => r.version));

  const sorted = [...ALL_MIGRATIONS].sort((a, b) => a.version - b.version);

  for (const migration of sorted) {
    if (applied.has(migration.version)) {
      continue;
    }

    await db.withTransactionAsync(async () => {
      await migration.up(db);
      await db.runAsync(
        'INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)',
        [migration.version, nowISO()],
      );
    });
  }
}
