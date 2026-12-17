// ESLint flat config.
//
// The repository had no ESLint at all, yet carried three `eslint-disable`
// comments for react-hooks/exhaustive-deps — suppressions for a linter that
// was not installed, so nothing could ever check them. The rules below are
// chosen for the failures that actually matter in this codebase rather than
// for maximum strictness: the money and sync bugs this audit found were all
// logic errors that type checking cannot see and that only review or tests
// catch, so the value here is in catching the class of mistake that repeats
// — not in re-reporting the 246 existing `as any` casts on day one.

import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  // `Dashboard.backup.tsx` was a 2,152-line copy of `Dashboard.tsx` that nothing
  // imported. It is deleted (it stays in history, so this is recoverable). Its
  // entry in `ignores` below is kept as a guard: if a future copy of the page is
  // ever added, it must not come back silently.
  {
    ignores: [
      'dist',
      'build',
      '.vercel',
      'node_modules',
      'coverage',
      'playwright-report',
      'test-results',
      'src/pages/Dashboard.backup.tsx',
    ],
  },

  js.configs.recommended,
  ...tseslint.configs.recommended,

  {
    files: [
      'src/**/*.{ts,tsx}',
      'e2e/**/*.ts',
      '*.config.ts',
      'supabase/functions/**/*.ts',
    ],
    languageOptions: {
      ecmaVersion: 2023,
      globals: { ...globals.browser, ...globals.node },
      parserOptions: {
        ecmaFeatures: { jsx: true },
      },
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      // This is the rule the three pre-existing eslint-disable comments were
      // written for. With it actually installed, they are enforced again.
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',

      // Dead code and unreferenced values are how this repo accumulates the
      // `Dashboard.backup.tsx`-class of problem, and the `sync.ts` dead ternary
      // (`? 'online' : 'online'`) that made the sync indicator lie.
      'no-constant-binary-expression': 'error',
      'no-self-compare': 'error',
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none', ignoreRestSiblings: true },
      ],

      // Silent failure is the most expensive defect class in this
      // codebase: empty `catch {}` blocks, several of which discarded money.
      //
      // Back to 'error', and now it can be. The 35 that were grandfathered in
      // as warnings have each been dealt with explicitly, one of two ways:
      //
      //   - a `console.warn`/`console.error` naming what failed, where the
      //     failure means lost data or a dead feature. `Settings.tsx`'s
      //     restore path is the reason this mattered: it ran `clear()` then
      //     `bulkPut()`, swallowed the throw, and showed "بازیابی انجام شد".
      //     A failed restore therefore emptied a table and reported success.
      //   - a comment explaining why the failure is genuinely expected and
      //     costs nothing, where logging would be noise. ESLint's `no-empty`
      //     treats a block containing a comment as non-empty, so a bare
      //     `catch {}` can no longer be written at all — you have to say which
      //     of the two it is.
      'no-empty': ['error', { allowEmptyCatch: false }],
      'no-useless-catch': 'error',

      // PHI must never reach the console. The repo has zero console.log today;
      // this keeps it that way, because `console.log(patient)` is the obvious
      // way to accidentally start.
      //
      // `info` is allowed alongside warn/error: the only use in the codebase is
      // realtimeSync.ts:420, a constant string with no interpolated data
      // ("[realtime] live sync connected"), which is how a device that silently
      // fails to subscribe ever gets noticed. The rule protects against
      // logging records, not against logging that the code ran.
      'no-console': ['error', { allow: ['info', 'warn', 'error'] }],

      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-expressions': 'off',
      '@typescript-eslint/no-empty-object-type': 'off',
      '@typescript-eslint/no-require-imports': 'off',
      'no-undef': 'off',
    },
  },

  // Test files get the strict-empty rules relaxed: a test that deliberately
  // swallows an error to assert the swallow behaviour is legitimate.
  {
    files: ['**/*.test.ts', '**/*.test.tsx', 'e2e/**/*.ts'],
    rules: {
      'no-empty': 'off',
      'no-console': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
      // A test that captures `this` to hand a fake `this` to a callback is
      // testing context binding on purpose.
      '@typescript-eslint/no-this-alias': 'off',
      'react-hooks/rules-of-hooks': 'off',
      'react-hooks/exhaustive-deps': 'off',
    },
  },

  // Config files and CLI helper scripts are Node, not browser.
  {
    files: [
      '*.config.ts',
      '*.js',
      '*.mjs',
      'scripts/**/*.mjs',
      'scripts/**/*.ts',
      'design-system/**/*.mjs',
      'design-system/**/*.cjs',
      'design-system/**/*.ts',
    ],
    languageOptions: { globals: globals.node },
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
    },
  },

  // The service worker is plain JS in public/, so it matched no block above and
  // was linted against bare `js.configs.recommended` with no globals at all —
  // which flagged every `self`, `caches` and `fetch` it legitimately uses.
  {
    files: ['public/sw.js', 'public/**/*.js'],
    languageOptions: {
      globals: { ...globals.serviceworker, ...globals.browser },
    },
    rules: {
      // A cache-first service worker legitimately swallows a failed fetch — the
      // whole design is "try the network, fall back to cache, never throw at
      // the page". `no-empty` is enforced everywhere else, where an empty catch
      // has cost this clinic real money.
      'no-empty': 'off',
      'prefer-const': 'off',
    },
  },

  // Edge Functions run on Deno, not in the browser and not in Node: they have
  // `Deno`, `fetch` and Web Push globals but neither `window` nor `document`.
  // Linting them under the browser globals meant every `Deno.*` reference was
  // an unresolved name, so the directory was effectively unlintable and was
  // being skipped in practice — one more rule that looked present but never ran.
  {
    files: ['supabase/functions/**/*.ts'],
    languageOptions: {
      globals: { ...globals.es2021 },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/ban-ts-comment': 'off',
      // Handlers here are fire-and-forget cron jobs with no UI to report to;
      // an empty catch is how "one bad row shouldn't stop the run" is written.
      'no-empty': 'off',
      // `console.log` IS the reporting channel for a Deno edge function: it
      // goes straight to the function logs in the Supabase dashboard, which is
      // how anyone finds out a cron run failed at all.
      'no-console': 'off',
    },
  },
)
