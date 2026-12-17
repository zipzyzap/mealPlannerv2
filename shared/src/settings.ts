// ---------------------------------------------------------------
// household settings: the rules for each value, shared by the server
// (checking what it saves) and the web app (checking the settings form)
// ---------------------------------------------------------------
import * as z from 'zod';

/** the fewest servings a meal can start at (matches the database CHECK) */
export const SERVINGS_MIN = 1;

/** the most servings a meal can start at (matches the database CHECK) */
export const SERVINGS_MAX = 50;

/** the longest time zone name the database accepts */
const TIME_ZONE_MAX_LENGTH = 64;

/** true when the runtime knows the time zone name; accepts UTC and older names that Intl's own list leaves out */
function isKnownTimeZone(name: string): boolean
{
    try
    {
        // the constructor throws a RangeError for a name it doesn't recognize
        new Intl.DateTimeFormat(undefined, { timeZone: name });
        return true;
    }
    catch
    {
        return false;
    }
}

/** an IANA time zone name, like America/Chicago or UTC */
const TimeZoneSchema = z
    .string()
    .min(1, 'choose a time zone')
    .max(TIME_ZONE_MAX_LENGTH, 'that time zone name is too long')
    .refine(isKnownTimeZone, 'unknown time zone');

/** the servings every planned meal starts at; a single meal can still be changed */
const DefaultServingsSchema = z
    .number()
    .int('use a whole number of servings')
    .min(SERVINGS_MIN, `use at least ${SERVINGS_MIN} serving`)
    .max(SERVINGS_MAX, `use at most ${SERVINGS_MAX} servings`);

/** what the settings page sends to save; unknown fields are rejected, so a typo can't be silently ignored */
export const SettingsUpdateSchema = z.strictObject({
    timeZone: TimeZoneSchema,
    defaultServings: DefaultServingsSchema,
});

/** the household settings as the API returns them */
export const SettingsSchema = SettingsUpdateSchema.extend({
    updatedAt: z.iso.datetime(),
});

/** the values the settings page can change */
export type SettingsUpdate = z.infer<typeof SettingsUpdateSchema>;

/** the household settings, including when they last changed */
export type Settings = z.infer<typeof SettingsSchema>;
