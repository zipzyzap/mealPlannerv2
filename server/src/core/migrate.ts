// ---------------------------------------------------------------
// database migrations: numbered .sql files in server/migrations, applied in order
// at startup; a checksum per file catches edits to migrations that already ran
// ---------------------------------------------------------------
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import * as z from 'zod';
import { inTransaction } from './db.ts';

/** the folder holding the migration files */
export const MIGRATIONS_DIR = resolve(import.meta.dirname, '../../migrations');

/** migration file names: four digits, an underscore, then lowercase words (0001_settings.sql) */
const FILE_NAME_PATTERN = /^(\d{4})_[a-z0-9_]+\.sql$/;

/** one migration: its number, file name, SQL text and checksum */
export interface Migration
{
    version: number;
    name: string;
    sql: string;
    checksum: string;
}

/** a row of the schema_migrations table, checked when it's read back */
const AppliedRowSchema = z.object({
    version: z.number(),
    name: z.string(),
    checksum: z.string(),
});

/** build a migration from its file name and SQL text */
export function toMigration(name: string, sql: string): Migration
{
    const match = FILE_NAME_PATTERN.exec(name);
    if (match === null)
    {
        throw new Error(`migration file name "${name}" must look like 0001_description.sql`);
    }

    // hash with LF line endings, so a Windows checkout (CRLF) gets the same checksum
    const normalized = sql.replaceAll('\r\n', '\n');
    return {
        version: Number(match[1]),
        name,
        sql: normalized,
        checksum: createHash('sha256')
            .update(normalized)
            .digest('hex'),
    };
}

/** read every migration file in a folder, in order, and check they're numbered 1, 2, 3... */
export function readMigrations(dir: string = MIGRATIONS_DIR): Migration[]
{
    const migrations = readdirSync(dir)
        .filter((file) => file.endsWith('.sql'))
        .map((file) => toMigration(file, readFileSync(join(dir, file), 'utf8')))
        .sort((a, b) => a.version - b.version);

    // numbers must run 1, 2, 3... with no gaps or repeats
    migrations.forEach((migration, index) =>
    {
        if (migration.version !== index + 1)
        {
            throw new Error(`migrations must be numbered 1, 2, 3... with no gaps or repeats; ${migration.name} is in position ${index + 1}`);
        }
    });

    return migrations;
}

/** apply every migration the database hasn't run yet; returns the names of the ones applied */
export function runMigrations(db: DatabaseSync, migrations: readonly Migration[]): string[]
{
    // the table that records which migrations have run
    db.exec(`
        CREATE TABLE IF NOT EXISTS schema_migrations
        (
            version INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            checksum TEXT NOT NULL,
            applied_at TEXT NOT NULL
        ) STRICT
    `);

    // compare what already ran against the files: nothing missing, nothing edited
    const applied = AppliedRowSchema
        .array()
        .parse(db
            .prepare('SELECT version, name, checksum FROM schema_migrations ORDER BY version')
            .all());
    for (const row of applied)
    {
        const file = migrations[row.version - 1];
        if (file === undefined)
        {
            throw new Error(`the database has migration ${row.name}, which this code doesn't; it was created by a newer version of the app`);
        }

        if (file.name !== row.name || file.checksum !== row.checksum)
        {
            throw new Error(`migration ${row.name} was changed after it was applied; put the change in a new migration instead`);
        }
    }

    // apply the rest in order, each in one transaction together with its record
    const pending = migrations.slice(applied.length);
    const record = db.prepare(`
        INSERT INTO schema_migrations (version, name, checksum, applied_at)
        VALUES (?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
    `);
    for (const migration of pending)
    {
        inTransaction(db, () =>
        {
            db.exec(migration.sql);
            record.run(migration.version, migration.name, migration.checksum);
        });
    }

    return pending.map((migration) => migration.name);
}
