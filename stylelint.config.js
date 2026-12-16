// ---------------------------------------------------------------
// Stylelint config for the app's single stylesheet (web/src/styles.css)
// ---------------------------------------------------------------

/** @type {import('stylelint').Config} */
export default {
    extends: ['stylelint-config-standard'],
    plugins: ['@stylistic/stylelint-plugin'],

    // a disable comment that hides nothing, or names no rule, is an error
    reportNeedlessDisables: true,
    reportInvalidScopeDisables: true,

    rules: {
        // 4-space indents, matching .editorconfig
        '@stylistic/indentation': 4,

        // Allman braces: "{" and "}" each on their own line, lined up with the selector
        '@stylistic/block-opening-brace-newline-before': 'always',
        '@stylistic/block-opening-brace-newline-after': 'always',
        '@stylistic/block-closing-brace-newline-before': 'always',

        // raw colors are only allowed in the theme block at the top of styles.css;
        // everywhere else uses var(--...), so a theme change is one edit
        'color-no-hex': true,
        'color-named': 'never',
        'function-disallowed-list': ['rgb', 'rgba', 'hsl', 'hsla', 'hwb', 'lab', 'lch', 'oklab', 'oklch', 'color'],
    },
};
