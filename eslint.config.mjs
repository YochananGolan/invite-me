import js from '@eslint/js'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import prettier from 'eslint-config-prettier'

// Root single-app lint. eslint-config-next pulls the React plugin and is
// currently incompatible with ESLint 10 via FlatCompat, so we lint with a
// minimal typescript-eslint flat config. Prettier owns formatting.
// apps/frontend and apps/backend keep their own configs until F4 deletes them,
// so they are excluded here to avoid double-linting the legacy sources.
export default tseslint.config(
  {
    ignores: [
      '.next/**',
      'node_modules/**',
      'apps/**',
      '.agents/**',
      'coverage/**',
      '.worktrees/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  // Browser + Node globals: Next app code runs in both environments.
  {
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
  },
  // CommonJS config files (next/postcss) and the Tailwind config use require()
  // and Node CJS globals by design — allow them there only.
  {
    files: ['*.js', '*.cjs', 'tailwind.config.ts'],
    languageOptions: {
      globals: { ...globals.node },
    },
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
  // Transferred legacy backend (STRICT as-is). These .js modules were copied
  // verbatim from the legacy repo (route handlers + provider/domain modules).
  // Per the migration's as-is rule we must not rewrite their logic to satisfy
  // lint, so we relax exactly the stylistic rules that collide with the legacy
  // code — unused catch/loop bindings, intentional empty catch blocks, and
  // intentional regex escapes. New TypeScript code is unaffected.
  {
    files: ['src/pages/api/**/*.js', 'src/lib/**/*.js', 'src/domain/**/*.js'],
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          args: 'none',
          caughtErrors: 'none',
          varsIgnorePattern: '^_',
          argsIgnorePattern: '^_',
        },
      ],
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-useless-escape': 'off',
    },
  },
  // Test files run under Vitest, which injects describe/it/expect/vi as globals
  // (test.globals = true). Playwright specs import their globals explicitly, but
  // live here too so the test tooling globals are available project-wide. This
  // block only adds Vitest globals; it does not relax any other rule.
  {
    files: [
      '**/*.test.ts',
      '**/*.test.tsx',
      'src/test/**/*.ts',
      'e2e/**/*.ts',
      'playwright.config.ts',
      'vitest.config.mts',
    ],
    languageOptions: {
      globals: { ...globals.vitest },
    },
  },
  prettier,
)
