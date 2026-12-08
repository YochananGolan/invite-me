import { fileURLToPath } from 'node:url'

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Shared alias so test imports resolve `@/*` the same way tsconfig does.
// `.mts` is loaded as ESM, so derive the dir from import.meta.url (no __dirname).
const srcDir = fileURLToPath(new URL('./src', import.meta.url))
const alias = {
  '@': srcDir,
}

/**
 * Two Vitest projects:
 *
 * - **component** (jsdom): React Client/synchronous Server Components exercised
 *   with React Testing Library. Loads src/test/setup.ts (jest-dom + axe + MSW).
 *   Vitest cannot execute async Server Components — those are covered by
 *   Playwright E2E only.
 * - **node**: pure/legacy modules — API routes (src/pages/api), src/lib and
 *   src/domain — run in Node with no DOM and no RTL setup. No tests ship here
 *   yet, but the project exists so those tests land in the right environment.
 *
 * Coverage is configured once at the root. Collection is intentionally scoped
 * to the files currently under test so CI stays green while most of the app is
 * untested; the include list widens as features land. This scopes collection while
 * keeping the same coverage thresholds.
 */
export default defineConfig({
  test: {
    projects: [
      {
        plugins: [react()],
        resolve: { alias },
        test: {
          name: 'component',
          environment: 'jsdom',
          globals: true,
          setupFiles: ['./src/test/setup.ts'],
          include: [
            'src/**/*.test.{ts,tsx}',
            // The auth store + hook wrap the browser Supabase client and touch
            // window/localStorage, so they need jsdom even though they live
            // under src/services (which the node project otherwise owns).
            'src/services/auth/auth-store.test.ts',
            'src/services/auth/use-auth.test.tsx',
          ],
          exclude: [
            'src/pages/api/**',
            'src/lib/**',
            'src/domain/**',
            // Adapter/service tests run in the node project (real fetch + MSW).
            // The auth store/hook tests are the exception (jsdom, included above).
            'src/services/!(auth)/**',
            'src/services/auth/auth-service.test.ts',
            'node_modules/**',
          ],
        },
      },
      {
        resolve: { alias },
        test: {
          name: 'node',
          environment: 'node',
          globals: true,
          include: [
            'src/pages/api/**/*.test.ts',
            'src/lib/**/*.test.ts',
            'src/domain/**/*.test.{ts,js}',
            // Feature adapters/services use real fetch + MSW and must run in
            // the node project (jsdom has no reliable global fetch here).
            'src/services/**/*.test.ts',
          ],
          exclude: [
            'node_modules/**',
            // The auth store/hook tests need jsdom and run in the component
            // project instead (window/localStorage + useSyncExternalStore).
            'src/services/auth/auth-store.test.ts',
            'src/services/auth/use-auth.test.tsx',
          ],
        },
      },
    ],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      // Scoped collection: only the files with tests today. Widen as features
      // land — do NOT lower the thresholds below to compensate.
      include: [
        'src/hooks/use-toast.ts',
        'src/components/base/text-field.tsx',
        'src/components/base/select.tsx',
        'src/domain/event-types.ts',
        'src/components/landing/event-type-grid.tsx',
        // M1-04 API client + feature adapters (contract seams under test).
        'src/lib/api/api-client.ts',
        'src/lib/api/api-config.ts',
        'src/lib/api/api-error.ts',
        'src/lib/api/token.ts',
        'src/services/auth/auth-service.ts',
        // M1-06 single auth authority (critical-logic tier).
        'src/services/auth/auth-state.ts',
        'src/services/auth/auth-store.ts',
        'src/services/auth/use-auth.ts',
        'src/components/auth/auth-form.tsx',
        // M1 auth-screens: phone/Google/OTP/full-name screens + client flow.
        // (Decorative chrome + preview page are Playwright-verified, not here.)
        'src/components/auth/auth-flow.ts',
        'src/components/auth/auth-modal.tsx',
        'src/components/auth/auth-entry-panel.tsx',
        'src/components/auth/otp-input.tsx',
        'src/components/auth/otp-step.tsx',
        'src/components/auth/full-name-step.tsx',
        // Email-auth parity: legacy email registration step + magic-link receiver.
        'src/components/auth/email-register-step.tsx',
        'src/app/verify-email/page.tsx',
        'src/components/base/bottom-sheet.tsx',
        'src/components/base/tabs.tsx',
        'src/hooks/use-media-query.ts',
        // Responsive foundation: breakpoint hook + shared mobile tab bar/icons.
        'src/hooks/use-breakpoint.ts',
        'src/components/shell/mobile-tab-bar.tsx',
        'src/components/shell/nav-icons.tsx',
        // M1-07 phone-OTP: E.164 normalization for Israeli numbers.
        'src/domain/phone.ts',
        'src/services/guests/guest-service.ts',
        // M1-05 DIRECT-Supabase repositories + shared error mapper (row-type
        // files are type-only and have no runtime to measure).
        'src/services/shared/repository-result.ts',
        'src/services/events/event-repository.ts',
        'src/services/guests/guest-repository.ts',
        'src/services/guests/guest-list-service.ts',
        'src/domain/guest-list.ts',
        'src/domain/guest-identity.ts',
        'src/lib/whatsapp-import/{contact-parser,config,handlers,replies,reply-worker}.ts',
        'src/services/guests/whatsapp-import-service.ts',
        'src/components/guests/use-whatsapp-import.ts',
        'src/components/guests/whatsapp-import-panel.tsx',
        'src/services/settings/user-settings-repository.ts',
        // Google OAuth server callback (code-exchange landing).
        'src/app/auth/callback/route.ts',
        // M1-08 server-side route guard (auth-tier critical logic).
        'src/lib/routing/public-paths.ts',
        'src/lib/routing/server-auth-state.ts',
        'src/lib/routing/resolve-guard.ts',
      ],
      exclude: [
        'src/test/**',
        '**/*.d.ts',
        '**/*.config.*',
        'src/pages/api/**',
        // Legacy transferred server helpers (JS) stay out of coverage; the new
        // TypeScript API client under src/lib/api/** is explicitly included.
        'src/lib/**/*.js',
        // event-types.ts is explicitly collected via `include`; other domain
        // modules (legacy JS) remain uncovered until their tests land.
        'src/domain/**/*.js',
        '.next/**',
        'apps/**',
      ],
      thresholds: {
        lines: 80,
        statements: 80,
        functions: 80,
        branches: 75,
      },
    },
  },
})
