// ---------------------------------------------------------------
// SQLite connection: opens the database file with the app's settings,
// plus a helper for saving several changes as one unit
// ---------------------------------------------------------------
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

/** the database file name inside the data folder */
const DATABASE_FILE_NAME = 'mealplanner.db';

/** how long a write waits for another write to finish before failing, in milliseconds */
const BUSY_TIMEOUT_MS = 5000;

/** the full path of the database file inside a data folder */
export function databasePath(dataDir: string): string
{
    return join(dataDir, DATABASE_FILE_NAME);
}

/** open (or create) the database at a path; ":memory:" gives a throwaway database for tests */
export function openDatabase(path: string): DatabaseSync
{
    // create the data folder on first run
    if (path !== ':memory:')
    {
        mkdirSync(dirname(path), { recursive: true });
    }

    // foreign keys on, so a row can't point at a row that doesn't exist
    const db = new DatabaseSync(path, {
        enableForeignKeyConstraints: true,
        timeout: BUSY_TIMEOUT_MS,
    });

    // write-ahead logging: reading never waits for a write in progress
    db.exec('PRAGMA journal_mode = WAL');

    // with WAL this stays consistent through a crash and skips a disk flush on every save
    db.exec('PRAGMA synchronous = NORMAL');

    return db;
}

/** run work as one transaction: every change is saved together, or none are if it throws */
export function inTransaction<T>(db: DatabaseSync, work: () => T): T
{
    // IMMEDIATE takes the write lock up front, so two writers can't deadlock halfway through
    db.exec('BEGIN IMMEDIATE');
    try
    {
        const result = work();
        db.exec('COMMIT');
        return result;
    }
    catch (error)
    {
        // undo the partial changes, if the transaction is still open
        if (db.isTransaction)
        {
            db.exec('ROLLBACK');
        }

        throw error;
    }
}
