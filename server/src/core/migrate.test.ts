import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { makeTempDir } from '../testing/tempDir.ts';
import { openDatabase } from './db.ts';
import { readMigrations, runMigrations, toMigration } from './migrate.ts';

/** make a temporary folder holding the given migration files */
function makeMigrationsDir(files: Record<string, string>): string
{
    const dir = makeTempDir();
    for (const [name, sql] of Object.entries(files))
    {
        writeFileSync(join(dir, name), sql);
    }

    return dir;
}

/** the first of two small test migrations */
const FIRST = toMigration('0001_first.sql', 'CREATE TABLE first (n INTEGER) STRICT');

/** the second of the small test migrations */
const SECOND = toMigration('0002_second.sql', 'CREATE TABLE second (n INTEGER) STRICT');

describe('the real migrations folder', () =>
{
    it('applies cleanly to a new database and creates the settings row', () =>
    {
        const db = openDatabase(':memory:');
        const applied = runMigrations(db, readMigrations());
        expect(applied[0]).toBe('0001_settings.sql');
        expect(db.prepare('SELECT time_zone, default_servings FROM household_settings').get()).toEqual({
            time_zone: 'UTC',
            default_servings: 4,
        });
        db.close();
    });
});

describe('runMigrations', () =>
{
    it('applies only migrations that have not run yet', () =>
    {
        const db = openDatabase(':memory:');
        expect(runMigrations(db, [FIRST])).toEqual(['0001_first.sql']);
        expect(runMigrations(db, [FIRST, SECOND])).toEqual(['0002_second.sql']);
        expect(runMigrations(db, [FIRST, SECOND])).toEqual([]);
        db.close();
    });

    it('refuses to start when an applied migration was edited', () =>
    {
        const db = openDatabase(':memory:');
        runMigrations(db, [FIRST]);
        const edited = toMigration('0001_first.sql', 'CREATE TABLE first (n INTEGER, extra TEXT) STRICT');
        expect(() => runMigrations(db, [edited])).toThrow(/0001_first\.sql was changed after it was applied/);
        db.close();
    });

    it('refuses to start when the database is newer than the code', () =>
    {
        const db = openDatabase(':memory:');
        runMigrations(db, [FIRST, SECOND]);
        expect(() => runMigrations(db, [FIRST])).toThrow(/has migration 0002_second\.sql, which this code doesn't/);
        db.close();
    });

    it('leaves no trace of a migration that fails partway', () =>
    {
        const db = openDatabase(':memory:');
        const broken = toMigration('0002_broken.sql', 'CREATE TABLE half (n INTEGER) STRICT; NOT VALID SQL');
        expect(() => runMigrations(db, [FIRST, broken])).toThrow();
        expect(db.prepare('SELECT name FROM sqlite_master WHERE name = \'half\'').get()).toBeUndefined();
        expect(runMigrations(db, [FIRST])).toEqual([]);
        db.close();
    });
});

describe('readMigrations', () =>
{
    it('reads files in number order and ignores files that are not .sql', () =>
    {
        const dir = makeMigrationsDir({
            '0002_second.sql': 'SELECT 2',
            '0001_first.sql': 'SELECT 1',
            'notes.md': 'not a migration',
        });
        expect(readMigrations(dir).map((migration) => migration.name)).toEqual(['0001_first.sql', '0002_second.sql']);
    });

    it('rejects a gap, a repeated number, and a badly named file', () =>
    {
        expect(() => readMigrations(makeMigrationsDir({ '0001_a.sql': '', '0003_c.sql': '' }))).toThrow(/no gaps or repeats/);
        expect(() => readMigrations(makeMigrationsDir({ '0001_a.sql': '', '0001_b.sql': '' }))).toThrow(/no gaps or repeats/);
        expect(() => readMigrations(makeMigrationsDir({ '1_settings.sql': '' }))).toThrow(/must look like 0001_description\.sql/);
    });

    it('gives the same checksum to LF and CRLF copies of a file', () =>
    {
        expect(toMigration('0001_a.sql', 'SELECT 1;\r\nSELECT 2;').checksum).toBe(toMigration('0001_a.sql', 'SELECT 1;\nSELECT 2;').checksum);
    });
});
