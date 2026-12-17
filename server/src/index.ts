// ---------------------------------------------------------------
// entry point: load settings, open and migrate the database, start the
// HTTP server, and shut everything down cleanly on Ctrl+C or a container stop
// ---------------------------------------------------------------
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { getRequestListener } from '@hono/node-server';
import { createApp, WEB_DIST_DIR } from './app.ts';
import { loadConfig, loadEnvFileIfPresent } from './core/config.ts';
import { databasePath, openDatabase } from './core/db.ts';
import { readMigrations, runMigrations } from './core/migrate.ts';

/** how long open requests get to finish during shutdown before the server is forced closed */
const SHUTDOWN_TIMEOUT_MS = 8000;

/** start the server; any failure here stops startup with the reason printed */
function main(): void
{
    // read the optional .env file first, so its values reach the settings
    loadEnvFileIfPresent();
    const config = loadConfig();

    // open the database and bring its tables up to date before accepting any request
    const db = openDatabase(databasePath(config.dataDir));
    const applied = runMigrations(db, readMigrations());
    console.log(applied.length > 0
        ? `database: applied ${applied.join(', ')}`
        : 'database: up to date');

    // serve the built web app only if a build exists (in development, Vite serves it)
    const webDir = existsSync(join(WEB_DIST_DIR, 'index.html')) ? WEB_DIST_DIR : undefined;
    const app = createApp(db, webDir);

    // Hono's error handler deals with failures, so each request's promise is deliberately not awaited
    const handleRequest = getRequestListener(app.fetch);
    const server = createServer((request, response) =>
    {
        void handleRequest(request, response);
    });

    // a failure to start listening (like the port already in use) stops the server with a clear message
    server.on('error', (error) =>
    {
        console.error(`server failed: ${error.message}`);
        db.close();
        process.exit(1);
    });

    server.listen(config.port, config.host, () =>
    {
        console.log(`listening on http://${config.host}:${config.port}`);
    });

    /** true once shutdown has started, so a repeated signal doesn't start it again */
    let shuttingDown = false;

    /** stop taking requests, let open ones finish, close the database, then exit */
    function shutDown(signal: string): void
    {
        // Ctrl+C can arrive twice (from the terminal and from the --watch supervisor); act on the first only
        if (shuttingDown)
        {
            return;
        }

        shuttingDown = true;
        console.log(`${signal} received: shutting down`);

        // if open requests take too long, cut them off so the database still closes cleanly
        const forceTimer = setTimeout(() =>
        {
            console.error(`requests still open after ${SHUTDOWN_TIMEOUT_MS} ms: forcing them closed`);
            server.closeAllConnections();
        }, SHUTDOWN_TIMEOUT_MS);

        server.close(() =>
        {
            clearTimeout(forceTimer);
            db.close();
            console.log('database closed');
            process.exit(0);
        });

        // idle keep-alive connections would otherwise hold the server open
        server.closeIdleConnections();
    }

    // stay subscribed, so a second signal is ignored instead of killing the process mid-shutdown
    process.on('SIGINT', shutDown);
    process.on('SIGTERM', shutDown);
}

main();
