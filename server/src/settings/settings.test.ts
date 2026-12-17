import type { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { SettingsSchema } from '../../../shared/src/settings.ts';
import { createApp } from '../app.ts';
import { openTestDatabase } from '../testing/database.ts';
import { getSettings } from './queries.ts';

/** send PUT /api/settings with a body; a string is sent as is, anything else as JSON */
async function putSettings(app: Hono, body: unknown): Promise<Response>
{
    return app.request('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: typeof body === 'string' ? body : JSON.stringify(body),
    });
}

/** read GET /api/settings as JSON */
async function readSettings(app: Hono): Promise<unknown>
{
    return (await app.request('/api/settings')).json();
}

describe('GET /api/settings', () =>
{
    it('answers with the starting values of a new install', async () =>
    {
        const app = createApp(openTestDatabase());

        // the shared schema also checks that updatedAt is a date and that no extra fields are sent
        const settings = SettingsSchema.parse(await readSettings(app));
        expect(settings).toMatchObject({ timeZone: 'UTC', defaultServings: 4 });
    });
});

describe('PUT /api/settings', () =>
{
    it('saves new settings and answers with what was stored', async () =>
    {
        const app = createApp(openTestDatabase());
        const response = await putSettings(app, { timeZone: 'America/Chicago', defaultServings: 6 });
        expect(response.status).toBe(200);

        const saved = await response.json();
        expect(saved).toMatchObject({ timeZone: 'America/Chicago', defaultServings: 6 });
        expect(await readSettings(app)).toEqual(saved);
    });

    it.each(['UTC', 'US/Central'])('accepts %s, a name missing from Intl\'s own time zone list', async (timeZone) =>
    {
        const response = await putSettings(createApp(openTestDatabase()), { timeZone, defaultServings: 4 });
        expect(response.status).toBe(200);
    });

    it('rejects a time zone the runtime does not know', async () =>
    {
        const response = await putSettings(createApp(openTestDatabase()), { timeZone: 'Mars/Olympus_Mons', defaultServings: 4 });
        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({
            error: 'invalid request',
            formErrors: [],
            fieldErrors: { timeZone: ['unknown time zone'] },
        });
    });

    it.each([0, 51, 2.5, '4'])('rejects %j servings', async (defaultServings) =>
    {
        const response = await putSettings(createApp(openTestDatabase()), { timeZone: 'UTC', defaultServings });
        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({
            error: 'invalid request',
            formErrors: [],
            fieldErrors: { defaultServings: [expect.any(String)] },
        });
    });

    it('rejects a missing field', async () =>
    {
        const response = await putSettings(createApp(openTestDatabase()), { timeZone: 'UTC' });
        expect(response.status).toBe(400);
        expect(await response.json()).toMatchObject({ fieldErrors: { defaultServings: [expect.any(String)] } });
    });

    it('rejects a field it does not know, like a misspelled name', async () =>
    {
        const response = await putSettings(createApp(openTestDatabase()), { timeZone: 'UTC', defaultServings: 4, servings: 6 });
        expect(response.status).toBe(400);
        expect(await response.json()).toMatchObject({ formErrors: [expect.stringContaining('servings')] });
    });

    it('answers a body that is not valid JSON with a JSON 400', async () =>
    {
        const response = await putSettings(createApp(openTestDatabase()), '{"timeZone": ');
        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({ error: 'Malformed JSON in request body' });
    });

    it('leaves the stored settings unchanged when a save is rejected', async () =>
    {
        const app = createApp(openTestDatabase());
        const before = await readSettings(app);
        await putSettings(app, { timeZone: 'America/Chicago', defaultServings: 99 });
        expect(await readSettings(app)).toEqual(before);
    });
});

describe('getSettings', () =>
{
    it('explains a missing settings row instead of failing with a confusing error', () =>
    {
        const db = openTestDatabase();
        db.exec('DELETE FROM household_settings');
        expect(() => getSettings(db)).toThrow(/household_settings row is missing/);
    });
});
