// ---------------------------------------------------------------
// Vitest config: unit tests for the server and shared workspaces
// ---------------------------------------------------------------
import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        // each workspace runs as its own project, so results are labeled by workspace
        projects: [
            {
                test: {
                    name: 'server',
                    include: ['server/src/**/*.test.ts'],
                    environment: 'node',
                },
            },
            {
                test: {
                    name: 'shared',
                    include: ['shared/src/**/*.test.ts'],
                    environment: 'node',
                },
            },
        ],
    },
});
