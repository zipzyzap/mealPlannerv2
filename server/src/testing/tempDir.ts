// ---------------------------------------------------------------
// test helper: temporary folders that delete themselves when the test ends
// ---------------------------------------------------------------
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { onTestFinished } from 'vitest';

/** make an empty temporary folder that is deleted when the current test finishes, pass or fail */
export function makeTempDir(): string
{
    const dir = mkdtempSync(join(tmpdir(), 'mealplanner-test-'));
    onTestFinished(() =>
    {
        rmSync(dir, { recursive: true, force: true });
    });

    return dir;
}
