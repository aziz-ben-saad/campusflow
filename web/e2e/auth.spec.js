import { test, expect } from '@playwright/test'

/**
 * E2E smoke tests for the auth flow. Requires backend + frontend running with
 * the standard seeded admin (test@example.com / password).
 *
 * Goal of these tests: validate that the **deployed app** boots and the
 * happy-path login works end-to-end. They are NOT a replacement for the
 * RTL feature tests — they cover the full integration (cookies, CORS,
 * Sanctum, etc.) that unit tests don't see.
 */
test.describe('Authentication', () => {
  test('login page renders', async ({ page }) => {
    await page.goto('/login')
    await expect(page.getByRole('heading', { name: /Connexion/i })).toBeVisible()
    await expect(page.getByLabel(/Email/i)).toBeVisible()
    await expect(page.getByLabel(/Mot de passe/i)).toBeVisible()
  })

  test('admin can log in and see the dashboard', async ({ page }) => {
    await page.goto('/login')
    await page.getByLabel(/Email/i).fill('test@example.com')
    await page.getByLabel(/Mot de passe/i).fill('password')
    await page.getByRole('button', { name: /Se connecter/i }).click()

    await expect(page).toHaveURL(/\/$/)
    // Some role-aware text must appear post-login.
    await expect(page.locator('body')).toContainText(/Tableau de bord|Étudiants/i)
  })

  test('forgot password flow shows the email confirmation card', async ({ page }) => {
    await page.goto('/login')
    await page.getByRole('link', { name: /mot de passe oublié/i }).click()
    await expect(page).toHaveURL(/forgot-password/)
    await page.getByLabel(/Email/i).fill('test@example.com')
    await page.getByRole('button', { name: /envoyer le lien/i }).click()
    await expect(page.locator('body')).toContainText(/un email vient de partir/i)
  })

  test('login with bad credentials shows error', async ({ page }) => {
    await page.goto('/login')
    await page.getByLabel(/Email/i).fill('nope@nowhere.test')
    await page.getByLabel(/Mot de passe/i).fill('wrongpass')
    await page.getByRole('button', { name: /Se connecter/i }).click()
    await expect(page.locator('[role="alert"]')).toContainText(/identifiants invalides/i)
  })
})
