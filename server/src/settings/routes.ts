// ---------------------------------------------------------------
// settings API: read and save the household settings
// ---------------------------------------------------------------
import type { DatabaseSync } from 'node:sqlite';
import { Hono } from 'hono';
import { SettingsUpdateSchema } from '../../../shared/src/settings.ts';
import { validateJson } from '../core/validate.ts';
import { getSettings, updateSettings } from './queries.ts';

/** routes for /api/settings */
export function settingsRoutes(db: DatabaseSync)
{
    return new Hono()
        .get('/', (c) => c.json(getSettings(db)))
        .put('/', validateJson(SettingsUpdateSchema), (c) => c.json(updateSettings(db, c.req.valid('json'))));
}
