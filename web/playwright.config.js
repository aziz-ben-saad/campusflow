import { defineConfig, devices } from '@playwright/test'

/**
 * Playwright config for CampusFlow E2E.
 *
 * Pre-requis avant de lancer (les serveurs ne sont PAS auto-démarrés ici —
 * voir e2e/README.md) :
 *   - api/  : `php artisan migrate:fresh --seed --force` puis `php artisan serve` (port 8000)
 *   - web/  : `npm run dev` (port 5173)
 *
 * Run :
 *   npx playwright test
 *   npx playwright test --headed       # voir le navigateur
 *   npx playwright test --ui           # mode interactif
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1, // serial — éviter les conflits sur la DB partagée
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    locale: 'fr-FR',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
})
