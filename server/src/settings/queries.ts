// ---------------------------------------------------------------
// household settings in the database: read and save the single row
// ---------------------------------------------------------------
import type { DatabaseSync } from 'node:sqlite';
import * as z from 'zod';
import { SettingsSchema, type Settings, type SettingsUpdate } from '../../../shared/src/settings.ts';

/** the columns every settings query returns */
const SETTINGS_COLUMNS = 'time_zone, default_servings, updated_at';

/** a settings row from SQLite, renamed to the API's field names and checked against the shared rules */
const SettingsRowSchema = z
    .object({
        time_zone: z.string(),
        default_servings: z.number(),
        updated_at: z.string(),
    })
    .transform((row) => ({
        timeZone: row.time_zone,
        defaultServings: row.default_servings,
        updatedAt: row.updated_at,
    }))
    .pipe(SettingsSchema);

/** turn a query result into settings; the row can only be missing if the database was edited by hand */
function toSettings(row: unknown): Settings
{
    if (row === undefined)
    {
        throw new Error('the household_settings row is missing; it is created by migration 0001_settings.sql');
    }

    return SettingsRowSchema.parse(row);
}

/** read the household settings */
export function getSettings(db: DatabaseSync): Settings
{
    const row = db
        .prepare(`SELECT ${SETTINGS_COLUMNS} FROM household_settings WHERE id = 1`)
        .get();
    return toSettings(row);
}

/** save new household settings and return them as stored */
export function updateSettings(db: DatabaseSync, update: SettingsUpdate): Settings
{
    // one statement saves and reads back, so the answer is exactly what was stored
    const row = db
        .prepare(`
            UPDATE household_settings
            SET
                time_zone = :timeZone,
                default_servings = :defaultServings,
                updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
            WHERE id = 1
            RETURNING ${SETTINGS_COLUMNS}
        `)
        .get({
            timeZone: update.timeZone,
            defaultServings: update.defaultServings,
        });
    return toSettings(row);
}
