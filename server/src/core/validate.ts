// ---------------------------------------------------------------
// request validation: checks a request body against a shared schema
// before the route runs, and answers a bad body with a 400 that names
// each field's problem, in one format for every feature
// ---------------------------------------------------------------
import { flattenErrors, sValidator } from '@hono/standard-validator';
import type * as z from 'zod';

/** check the JSON body against a schema; the route reads the checked body with c.req.valid('json') */
export function validateJson<Schema extends z.ZodType>(schema: Schema)
{
    return sValidator('json', schema, (result, c) =>
    {
        // formErrors: problems with the body as a whole; fieldErrors: problems keyed by field name
        if (!result.success)
        {
            return c.json({ error: 'invalid request', ...flattenErrors(result.error) }, 400);
        }
    });
}
