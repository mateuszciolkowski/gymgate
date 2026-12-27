import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    rules: {
      // React Compiler diagnostics (react-hooks v7) flag pre-existing patterns
      // (setState in effects, refs mirrored during render). Warn until refactored,
      // so the CI lint gate still fails on the classic rules.
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/refs': 'warn',
      'react-hooks/purity': 'warn',
      'react-hooks/immutability': 'warn',
      'react-hooks/preserve-manual-memoization': 'warn',
      'react-refresh/only-export-components': ['error', { allowExportNames: ['useAuth'] }],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['**/*.test.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: 'Literal[value=/[\\u2013\\u2014]/]', message: 'No long dashes in texts (owner, 2026-12-27): use a comma, a colon, "do" or a hyphen in ranges.' },
        { selector: 'JSXText[value=/[\\u2013\\u2014]/]', message: 'No long dashes in texts (owner, 2026-12-27): use a comma, a colon, "do" or a hyphen in ranges.' },
        { selector: 'TemplateElement[value.raw=/[\\u2013\\u2014]/]', message: 'No long dashes in texts (owner, 2026-12-27): use a comma, a colon, "do" or a hyphen in ranges.' },
      ],
    },
  },
  {
    files: ['**/*.test.{ts,tsx}'],
    rules: { '@typescript-eslint/no-explicit-any': 'off' },
  },
])
