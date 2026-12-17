// ---------------------------------------------------------------
// test helper: a throwaway database with every migration applied
// ---------------------------------------------------------------
import type { DatabaseSync } from 'node:sqlite';
import { onTestFinished } from 'vitest';
import { openDatabase } from '../core/db.ts';
import { readMigrations, runMigrations } from '../core/migrate.ts';

/** open an in-memory database with the real migrations applied; it closes when the current test finishes */
export function openTestDatabase(): DatabaseSync
{
    const db = openDatabase(':memory:');
    runMigrations(db, readMigrations());
    onTestFinished(() =>
    {
        // a test may have closed it already, on purpose
        if (db.isOpen)
        {
            db.close();
        }
    });

    return db;
}
