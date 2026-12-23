import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test('equal budgets, missing signals, comparison log and adaptive draft', async ({ page }) => {
  await page.request.post('/api/auth/register', {
    data: { name: 'Student', email: randomUUID() + '@example.com', password: 'test-password' },
  })
  await page.goto('/dashboard')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await click('Try Sample Notes')
  await click('Generate Summary')
  await page.getByText('Adaptive revision · Compare drafts').click()
  await page.getByLabel('Topic 1', { exact: true }).fill('Regression')
  await page.getByLabel('weakness 1').fill('1')
  await page.getByLabel('Practice minutes').fill('0.5')
  await click('Compare drafts')
  const scores = page.getByRole('region', { name: 'Topic priorities' })
  await expect(scores).toContainText('exam unavailable')
  await expect(page.getByText('100 words at 200 words/min')).toBeVisible()
  await page
    .locator('.comparison-columns')
    .screenshot({ path: test.info().outputPath('compare.png'), animations: 'disabled' })
  await page.getByLabel('Feedback on this comparison').fill('Review this topic.')
  const downloading = page.waitForEvent('download')
  await click('Download comparison log')
  const log = JSON.parse(await readFile(await (await downloading).path(), 'utf8'))
  expect(log.feedback).toBe('Review this topic.')
  expect(log.run.baseline.words).toBeLessThanOrEqual(100)
  expect(log.run.adaptive.words).toBeLessThanOrEqual(100)
  expect(log.run.priorities[0].values.weakness).toBe(1)
  await page.getByText('Save or export adaptive draft').click()
  await expect(page.getByRole('heading', { name: 'Revision draft' })).toBeVisible()
  await page.setViewportSize({ width: 375, height: 812 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
})
