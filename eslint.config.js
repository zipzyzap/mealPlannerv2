// ---------------------------------------------------------------
// ESLint config for the whole repo (flat config format)
// ---------------------------------------------------------------
import { builtinModules } from 'node:module';
import { defineConfig, globalIgnores } from 'eslint/config';
import eslint from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import jsdoc from 'eslint-plugin-jsdoc';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

/** node-only globals that would crash in the browser */
const NODE_GLOBALS = ['process', 'Buffer', 'global', '__dirname', '__filename', 'require', 'module'];

/** node built-in module names without the "node:" prefix (fs, path, ...) */
const NODE_MODULES = builtinModules.filter((name) => !name.startsWith('node:'));

/** top-level declarations that need a comment, exported or not */
const TOP_LEVEL_CONTEXTS = [
    'Program > VariableDeclaration',
    'Program > ExportNamedDeclaration > VariableDeclaration',
    'Program > TSInterfaceDeclaration',
    'Program > ExportNamedDeclaration > TSInterfaceDeclaration',
    'Program > TSTypeAliasDeclaration',
    'Program > ExportNamedDeclaration > TSTypeAliasDeclaration',
];

export default defineConfig(
    // never lint generated output or local data
    globalIgnores(['**/dist/', '**/coverage/', 'playwright-report/', 'test-results/', 'data/']),

    // recommended JavaScript and TypeScript rules, including type-aware checks
    eslint.configs.recommended,
    tseslint.configs.recommendedTypeChecked,
    {
        languageOptions: {
            parserOptions: {
                projectService: true,
                tsconfigRootDir: import.meta.dirname,
            },
        },
    },

    // plain .js files (the lint configs) aren't in a tsconfig, so type-aware rules are off for them
    {
        files: ['**/*.js'],
        extends: [tseslint.configs.disableTypeChecked],
    },

    // formatting: 4-space indents, Allman braces, single quotes, semicolons
    stylistic.configs.customize({
        indent: 4,
        quotes: 'single',
        semi: true,
        jsx: true,
        arrowParens: true,
        braceStyle: 'allman',
        commaDangle: 'always-multiline',
    }),

    // one chained method per line once a chain has more than one call
    {
        rules: {
            '@stylistic/newline-per-chained-call': ['error', { ignoreChainWithDepth: 1 }],
        },
    },

    // test files: a two-call assertion like expect(x).toBe(y) may stay on one line
    {
        files: ['**/*.test.ts'],
        rules: {
            '@stylistic/newline-per-chained-call': ['error', { ignoreChainWithDepth: 2 }],
        },
    },

    // every function, method, class and top-level declaration needs a /** */ comment with text
    {
        plugins: { jsdoc },
        rules: {
            'jsdoc/require-jsdoc': ['error', {
                require: {
                    FunctionDeclaration: true,
                    MethodDefinition: true,
                    ClassDeclaration: true,
                },
                contexts: TOP_LEVEL_CONTEXTS,
            }],
            'jsdoc/require-description': 'error',
        },
    },

    // React hook rules for the web app
    {
        files: ['web/src/**/*.{ts,tsx}'],
        extends: [reactHooks.configs.flat['recommended-latest']],
        rules: {
            // a missing effect dependency is a real bug, so it fails the build instead of warning
            'react-hooks/exhaustive-deps': 'error',
        },
    },

    // browser code: block node-only globals and modules, and allow only type imports from the server
    {
        files: ['web/src/**/*.{ts,tsx}'],
        rules: {
            'no-restricted-globals': ['error', ...NODE_GLOBALS.map((name) => ({
                name,
                message: 'node-only global: this code runs in the browser',
            }))],
            'no-restricted-imports': 'off',
            '@typescript-eslint/no-restricted-imports': ['error', {
                paths: NODE_MODULES.map((name) => ({
                    name,
                    message: 'node module: this code runs in the browser',
                })),
                patterns: [
                    {
                        group: ['node:*'],
                        message: 'node module: this code runs in the browser',
                    },
                    {
                        regex: '(^|/)server/',
                        allowTypeImports: true,
                        message: 'web code may only import types from the server (import type ...)',
                    },
                ],
            }],
        },
    },
);
