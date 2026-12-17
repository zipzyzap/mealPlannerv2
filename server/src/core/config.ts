// ---------------------------------------------------------------
// server settings: read from environment variables and validated once at startup
// ---------------------------------------------------------------
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import * as z from 'zod';

/** the repo root, so a relative data folder doesn't depend on where the server was started */
const REPO_ROOT = resolve(import.meta.dirname, '../../..');

/** the optional .env file at the repo root (see .env.example) */
const ENV_FILE = resolve(REPO_ROOT, '.env');

/** load a .env file into the environment if it exists; values already set (by Docker or the test runner) win */
export function loadEnvFileIfPresent(path: string = ENV_FILE): void
{
    if (existsSync(path))
    {
        process.loadEnvFile(path);
    }
}

/** treat a blank value (PORT=) the same as a missing one, so the default applies */
function blankAsMissing(value: unknown): unknown
{
    return value === '' ? undefined : value;
}

/** the environment variables the server reads, their defaults, and the shape the app uses */
const ConfigSchema = z
    .object({
        PORT: z.preprocess(blankAsMissing, z.coerce
            .number()
            .int()
            .min(1)
            .max(65535)
            .default(3000)),
        HOST: z.preprocess(blankAsMissing, z
            .string()
            .default('127.0.0.1')),
        DATA_DIR: z.preprocess(blankAsMissing, z
            .string()
            .default('data')),
    })
    .transform((raw) => ({
        port: raw.PORT,
        host: raw.HOST,
        // an absolute path is kept as is; a relative one is anchored at the repo root
        dataDir: resolve(REPO_ROOT, raw.DATA_DIR),
    }));

/** validated server settings, ready to use */
export type Config = z.output<typeof ConfigSchema>;

/** read and validate the server settings; stops with every problem listed if any value is invalid */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config
{
    // check every setting at once, so one error message lists every problem
    const result = ConfigSchema.safeParse(env);
    if (!result.success)
    {
        throw new Error(`invalid server settings:\n${z.prettifyError(result.error)}`);
    }

    return result.data;
}
