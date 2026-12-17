import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { makeTempDir } from '../testing/tempDir.ts';
import { databasePath, inTransaction, openDatabase } from './db.ts';

describe('openDatabase', () =>
{
    it('creates the data folder and turns on WAL and foreign keys', () =>
    {
        const path = databasePath(join(makeTempDir(), 'nested', 'data'));
        const db = openDatabase(path);
        expect(db.prepare('PRAGMA journal_mode').get()).toEqual({ journal_mode: 'wal' });
        expect(db.prepare('PRAGMA foreign_keys').get()).toEqual({ foreign_keys: 1 });
        db.close();
    });
});

describe('inTransaction', () =>
{
    it('saves every change when the work succeeds', () =>
    {
        const db = openDatabase(':memory:');
        db.exec('CREATE TABLE t (n INTEGER) STRICT');
        inTransaction(db, () =>
        {
            db.exec('INSERT INTO t VALUES (1)');
            db.exec('INSERT INTO t VALUES (2)');
        });
        expect(db.prepare('SELECT COUNT(*) AS c FROM t').get()).toEqual({ c: 2 });
        db.close();
    });

    it('saves nothing when the work throws partway', () =>
    {
        const db = openDatabase(':memory:');
        db.exec('CREATE TABLE t (n INTEGER) STRICT');
        expect(() => inTransaction(db, () =>
        {
            db.exec('INSERT INTO t VALUES (1)');
            throw new Error('fail after the first insert');
        })).toThrow('fail after the first insert');
        expect(db.prepare('SELECT COUNT(*) AS c FROM t').get()).toEqual({ c: 0 });
        expect(db.isTransaction).toBe(false);
        db.close();
    });
});
