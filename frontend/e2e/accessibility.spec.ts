import { expect, test, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { randomUUID } from 'node:crypto'

async function check(page: Page, name: string) {
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all(
      document.getAnimations().map((animation) => animation.finished.catch(() => undefined)),
    )
  })
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect
    .soft(
      violations.map((issue) => ({
        id: issue.id,
        nodes: issue.nodes.map((node) => [node.target, node.failureSummary]),
      })),
      name,
    )
    .toEqual([])
}

test('automated accessibility checks across study surfaces', async ({ page }) => {
  test.setTimeout(90000)
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.getByLabel('Email address')).toBeVisible()
  await check(page, 'Sign in')
  await page.getByRole('button', { name: /open notebook/i }).click()
  await check(page, 'Open notebook')
  await page.getByRole('link', { name: 'Sign up' }).click()
  await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  await check(page, 'Sign up in dark mode')
  const registration = await page.request.post('/api/auth/register', {
    data: { name: 'Student', email: randomUUID() + '@example.com', password: 'Test password' },
  })
  expect(registration.status()).toBe(201)
  await page.goto('/dashboard')
  await expect(page.getByText('No source text yet')).toBeVisible()
  await check(page, 'Workspace in dark mode')
  await page.getByRole('button', { name: 'Switch to light mode' }).click()
  await page.getByRole('button', { name: 'Try Sample Notes' }).click()
  await page.getByRole('button', { name: 'Generate Summary' }).click()
  await expect(page.getByRole('heading', { name: 'Generated Summary' })).toBeVisible()
  await check(page, 'Summary')
  await page.getByRole('button', { name: 'Study flashcards' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await check(page, 'Flashcards')
  await page.keyboard.press('Escape')
  await page.getByRole('tab', { name: /My Library/ }).click()
  await check(page, 'Library')
  await page.getByRole('tab', { name: 'How Nukta Works' }).click()
  await expect(page.getByRole('heading', { name: 'Model evaluation', exact: true })).toBeVisible()
  await check(page, 'Pipeline')
  await page.getByRole('tab', { name: 'Settings' }).click()
  await check(page, 'Settings')
})
