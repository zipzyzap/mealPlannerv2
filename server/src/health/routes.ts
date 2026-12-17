// ---------------------------------------------------------------
// health check: answers "is the server up and can it read the database?"
// for Docker, CI and the browser test runner
// ---------------------------------------------------------------
import type { DatabaseSync } from 'node:sqlite';
import { Hono } from 'hono';

/** routes for /api/health */
export function healthRoutes(db: DatabaseSync)
{
    return new Hono()
        .get('/', (c) =>
        {
            // a trivial query proves the database is open and readable
            db
                .prepare('SELECT 1')
                .get();

            return c.json({ status: 'ok' });
        });
}
