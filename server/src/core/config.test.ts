import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeTempDir } from '../testing/tempDir.ts';
import { loadConfig, loadEnvFileIfPresent } from './config.ts';

/** the repo root, worked out the same way config.ts does */
const REPO_ROOT = resolve(import.meta.dirname, '../../..');

describe('loadConfig', () =>
{
    it('uses the defaults when nothing is set', () =>
    {
        expect(loadConfig({})).toEqual({
            port: 3000,
            host: '127.0.0.1',
            dataDir: resolve(REPO_ROOT, 'data'),
        });
    });

    it('treats blank values as missing', () =>
    {
        expect(loadConfig({ PORT: '', HOST: '', DATA_DIR: '' }).port).toBe(3000);
    });

    it('reads values that are set', () =>
    {
        expect(loadConfig({ PORT: '3100', HOST: '0.0.0.0', DATA_DIR: '/srv/meals' })).toEqual({
            port: 3100,
            host: '0.0.0.0',
            dataDir: '/srv/meals',
        });
    });

    it('anchors a relative data folder at the repo root, not the current folder', () =>
    {
        expect(loadConfig({ DATA_DIR: 'data/e2e' }).dataDir).toBe(resolve(REPO_ROOT, 'data/e2e'));
    });

    it('rejects a port that is out of range or not a number, naming the setting', () =>
    {
        expect(() => loadConfig({ PORT: '70000' })).toThrow(/PORT/);
        expect(() => loadConfig({ PORT: 'abc' })).toThrow(/PORT/);
    });
});

describe('loadEnvFileIfPresent', () =>
{
    afterEach(() =>
    {
        // put back any environment variables the test changed
        vi.unstubAllEnvs();
    });

    it('loads values from the file but never overwrites ones already set', () =>
    {
        vi.stubEnv('PORT', '1111');
        vi.stubEnv('MEALPLANNER_TEST_HOST', undefined);
        const path = join(makeTempDir(), '.env');
        writeFileSync(path, 'PORT=2222\nMEALPLANNER_TEST_HOST=0.0.0.0\n');
        loadEnvFileIfPresent(path);
        expect(process.env.PORT).toBe('1111');
        expect(process.env.MEALPLANNER_TEST_HOST).toBe('0.0.0.0');
    });

    it('does nothing when the file does not exist', () =>
    {
        expect(() => loadEnvFileIfPresent(join(makeTempDir(), '.env'))).not.toThrow();
    });
});
