import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'

test('queue with consent, reopen after reload, save and remove only the job', async ({ page }) => {
  const external: string[] = []
  page.on('request', (r) => {
    if (new URL(r.url()).hostname !== '127.0.0.1') external.push(r.url())
  })
  const res = await page.request.post('/api/auth/register', {
    data: { name: 'Student', email: randomUUID() + '@example.com', password: 'Test password' },
  })
  expect(res.status()).toBe(201)
  await page.goto('/dashboard')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await click('Try Sample Notes')
  const queue = page.getByText('Background summaries', { exact: true })
  await queue.click()
  await expect(page.getByRole('button', { name: 'Add to queue' })).toBeDisabled()
  await page.getByLabel(/Keep this full source/).check()
  await click('Add to queue')
  await expect(page.getByText('completed · attempt 1')).toBeVisible()
  await page.reload()
  await queue.click()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByRole('button', { name: 'Read summary' })).toBeVisible()
  await page.locator('.settings').screenshot({ path: test.info().outputPath('queue.png') })
  await click('Read summary')
  await expect(page.getByRole('dialog')).toContainText('Machine Learning Foundations')
  await click('Save Summary')
  await expect(page.getByRole('button', { name: 'Saved to history' })).toBeVisible()
  await page.keyboard.press('Escape')
  await click('Remove job')
  await click('Confirm removal')
  await expect(page.getByText('No background summaries yet.')).toBeVisible()
  expect(await (await page.request.get('/api/summaries')).json()).toHaveLength(1)
  expect(external).toEqual([])
})
