import { expect, test } from '@playwright/test'
import { randomUUID } from 'node:crypto'

test('reading and privacy settings persist and control the saved note', async ({ page }) => {
  test.setTimeout(60000)
  const response = await page.request.post('/api/auth/register', {
    data: { name: 'Student', email: randomUUID() + '@example.com', password: 'Test password' },
  })
  expect(response.status()).toBe(201)
  await page.goto('/dashboard')
  const tab = (name: string) => page.getByRole('tab', { name })
  await tab('Home').press('End')
  await expect(tab('Settings')).toBeFocused()
  await page.getByLabel('Reading speed').selectOption('100')
  await page.getByLabel('Keep a source excerpt').uncheck()
  await page.getByLabel('Reduce motion').check()
  await expect(page.getByText('Saved in this browser.')).toBeVisible()
  await page.reload()
  await tab('Settings').click()
  await expect(page.getByLabel('Reading speed')).toHaveValue('100')
  await expect(page.getByLabel('Keep a source excerpt')).not.toBeChecked()
  await expect(page.locator('html')).toHaveClass(/quiet/)
  await page.evaluate(() => document.fonts.ready)
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') await page.getByTitle('Switch to dark mode').click()
    for (const [width, height] of [[1920,1080],[1440,900],[1366,768],[1024,768],[768,1024],[390,844],[375,812]]) {
      await page.setViewportSize({ width, height })
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      await page.screenshot({ path: test.info().outputPath(`settings-${theme}-${width}.png`), fullPage: true })
    }
  }
  await tab('Home').click()
  await page.getByRole('button', { name: 'Try Sample Notes' }).click()
  await page.getByRole('button', { name: 'Generate Summary' }).click()
  await expect(page.getByText(/saved at 100 words/)).toBeVisible()
  await page.getByRole('button', { name: 'Save Summary' }).click()
  await expect(page.getByRole('button', { name: 'Saved to history' })).toBeVisible()
  const [saved] = await (await page.request.get('/api/summaries')).json()
  expect(saved.source_snippet).toBe('')
  expect(saved.content.length).toBeGreaterThan(0)
})
