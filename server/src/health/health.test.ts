import { describe, expect, it, vi } from 'vitest';
import { openDatabase } from '../core/db.ts';
import { healthRoutes } from './routes.ts';

describe('GET /api/health', () =>
{
    it('answers ok when the database is readable', async () =>
    {
        const db = openDatabase(':memory:');
        const response = await healthRoutes(db).request('/');
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ status: 'ok' });
        db.close();
    });

    it('answers with a server error when the database is closed', async () =>
    {
        const db = openDatabase(':memory:');
        db.close();

        // Hono logs the failure; keep it out of the test output but prove it happened
        const logged = vi
            .spyOn(console, 'error')
            .mockImplementation(() => undefined);
        const response = await healthRoutes(db).request('/');
        expect(response.status).toBe(500);
        expect(logged).toHaveBeenCalledOnce();
        logged.mockRestore();
    });
});
