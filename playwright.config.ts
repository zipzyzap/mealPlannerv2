// ---------------------------------------------------------------
// Playwright config: browser tests for the layout at the iPhone Duo sizes
// ---------------------------------------------------------------
import { resolve } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

/** true on GitHub Actions, which sets CI=true */
const IS_CI = Boolean(process.env.CI);

/** port for the test server, kept apart from the dev server */
const PORT = 3100;

/** throwaway database folder, wiped before every run (absolute, because npm runs the server from server/) */
const DATA_DIR = resolve(import.meta.dirname, 'data/e2e');

export default defineConfig({
    testDir: './e2e',

    // fail CI if a test.only was left in by accident
    forbidOnly: IS_CI,

    // retry once in CI, where a slow shared machine can cause a one-off failure
    retries: IS_CI ? 1 : 0,

    // CI: annotations on the pull request plus an HTML report to download; locally: a plain list
    reporter: IS_CI ? [['github'], ['html', { open: 'never' }]] : 'list',

    // every test talks to the test server; failed tests keep a trace (npx playwright show-trace)
    use: {
        baseURL: `http://127.0.0.1:${PORT}`,
        trace: 'retain-on-failure',
    },

    // Chromium everywhere; WebKit (Safari's engine) only in CI, since it won't run on Fedora
    projects: [
        { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
        ...(IS_CI ? [{ name: 'webkit', use: { ...devices['Desktop Safari'] } }] : []),
    ],

    // build the web app, then start the real server on a fresh database
    webServer: {
        command: `rm -rf "${DATA_DIR}" && npm run build && npm run start`,
        url: `http://127.0.0.1:${PORT}/api/health`,
        reuseExistingServer: !IS_CI,
        env: {
            PORT: String(PORT),
            DATA_DIR,
        },
    },
});
