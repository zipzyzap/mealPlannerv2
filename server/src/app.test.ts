import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from './app.ts';
import { openDatabase } from './core/db.ts';
import { makeTempDir } from './testing/tempDir.ts';

/** make a stand-in for the built web app: an index.html page and one script file */
function makeWebDir(): string
{
    const dir = makeTempDir();
    mkdirSync(join(dir, 'assets'));
    writeFileSync(join(dir, 'index.html'), '<!doctype html><title>app</title>');
    writeFileSync(join(dir, 'assets', 'main.js'), 'console.log(1);');
    return dir;
}

describe('createApp', () =>
{
    it('serves the API under /api', async () =>
    {
        const response = await createApp(openDatabase(':memory:')).request('/api/health');
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ status: 'ok' });
    });

    it('adds security headers to every response', async () =>
    {
        const response = await createApp(openDatabase(':memory:')).request('/api/health');
        expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    });

    it('answers an unknown API path with a JSON 404, not the web page', async () =>
    {
        const response = await createApp(openDatabase(':memory:'), makeWebDir()).request('/api/nope');
        expect(response.status).toBe(404);
        expect(await response.json()).toEqual({ error: 'not found' });
    });

    it('serves real files from the web build, and index.html for app pages', async () =>
    {
        const app = createApp(openDatabase(':memory:'), makeWebDir());
        expect(await (await app.request('/assets/main.js')).text()).toBe('console.log(1);');
        expect(await (await app.request('/settings')).text()).toContain('<title>app</title>');
    });

    it('hides the details of an unexpected error from the browser', async () =>
    {
        const db = openDatabase(':memory:');
        db.close();
        const logged = vi
            .spyOn(console, 'error')
            .mockImplementation(() => undefined);
        const response = await createApp(db).request('/api/health');
        expect(response.status).toBe(500);
        expect(await response.json()).toEqual({ error: 'internal server error' });
        expect(logged).toHaveBeenCalledOnce();
        logged.mockRestore();
    });
});
