// ---------------------------------------------------------------
// the app: every feature's API routes under /api, the built web app
// in production, security headers, and JSON errors for the API
// ---------------------------------------------------------------
import { resolve } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { secureHeaders } from 'hono/secure-headers';
import { healthRoutes } from './health/routes.ts';
import { settingsRoutes } from './settings/routes.ts';

/** the built web app (npm run build), served by this server in production */
export const WEB_DIST_DIR = resolve(import.meta.dirname, '../../web/dist');

/** every API route, under /api; the web app's typed client is built from this */
export function createApi(db: DatabaseSync)
{
    return new Hono()
        .basePath('/api')
        .route('/health', healthRoutes(db))
        .route('/settings', settingsRoutes(db));
}

/** the API's shape, imported (types only) by the web app's typed client */
export type AppType = ReturnType<typeof createApi>;

/** the whole app; pass webDir to also serve the built web app */
export function createApp(db: DatabaseSync, webDir?: string): Hono
{
    const app = new Hono();

    // standard security headers on every response
    app.use(secureHeaders());

    app.route('/', createApi(db));

    // an unknown API path gets a JSON 404, never the web app's page
    app.all('/api/*', (c) => c.json({ error: 'not found' }, 404));

    // the built web app: real files first, then index.html for app pages like /settings
    if (webDir !== undefined)
    {
        app.use('*', serveStatic({ root: webDir }));
        app.get('*', serveStatic({ root: webDir, path: 'index.html' }));
    }

    // known HTTP errors keep their status; anything else is logged, and the browser gets no details
    app.onError((error, c) =>
    {
        if (error instanceof HTTPException)
        {
            // an error that carries its own response sends it unchanged; the rest answer in JSON,
            // like a malformed request body, which Hono would otherwise answer in plain text
            return error.res === undefined
                ? c.json({ error: error.message }, error.status)
                : error.getResponse();
        }

        console.error(error);
        return c.json({ error: 'internal server error' }, 500);
    });

    return app;
}
