import { expect, test } from '@playwright/test'
import { randomUUID } from 'node:crypto'

const source = [
  'A watershed is an area of land that drains into a common outlet.',
  'Rainfall supplies water to streams and lakes.',
  'Runoff is water that flows over the ground.',
  'Infiltration is the movement of water into soil.',
  'An aquifer is a layer of rock that stores groundwater.',
  'Evaporation is the change from liquid water to vapor.',
  'Condensation is the change from water vapor to liquid.',
  'Transpiration is the release of water vapor by plants.',
  'Paved surfaces reduce infiltration and increase runoff.',
  'Trees can slow runoff during intense storms.',
].join(' ')

test.beforeEach(async ({ page }) => {
  const registration = await page.request.post('/api/auth/register', {
    data: {
      name: 'Alex Morgan',
      email: randomUUID().slice(0, 8) + '@example.com',
      password: 'Test password',
    },
  })
  expect(registration.status()).toBe(201)
})

test('generates grounded summaries in both formats entirely over loopback', async ({ page }) => {
  const external: string[] = []
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.hostname === '127.0.0.1') return route.continue()
    external.push(url.origin)
    await route.abort()
  })
  await page.setViewportSize({ width: 1366, height: 900 })
  await page.goto('/dashboard')
  const generate = page.getByRole('button', { name: 'Generate Summary' })
  await expect(generate).toBeDisabled()
  await page.getByRole('button', { name: 'Paste text' }).click()
  await page.getByRole('textbox').fill(source)
  await page.getByRole('button', { name: 'Structured Headings' }).click()
  await page.getByRole('button', { name: 'Short', exact: true }).click()
  const posted = page.waitForRequest('**/api/summarize')
  await generate.click()
  expect((await posted).postDataJSON()).toEqual({
    text: source,
    title: '',
    length: 'short',
    style: 'structured_headings',
  })
  const result = page.getByRole('region', { name: 'Generated Summary' })
  await expect(result.getByRole('heading', { name: 'Overview' })).toBeVisible()
  await expect(result.getByText('Local extractive')).toBeVisible()
  await expect(result.getByText('1 chunk')).toBeVisible()
  await expect(result.getByText(/% of source/)).toBeVisible()
  const insights = page.getByRole('region', { name: 'Key Terms & Important Points' })
  expect(await insights.locator('dt').count()).toBeGreaterThanOrEqual(6)
  expect(await insights.locator('li').count()).toBeGreaterThanOrEqual(3)
  await page.screenshot({ path: test.info().outputPath('summary.png'), fullPage: true })
  await page.getByRole('button', { name: 'Bullet Points' }).click()
  await expect(result).toHaveCount(0)
  await page.getByRole('button', { name: 'Long', exact: true }).click()
  await generate.click()
  await expect(result.locator('li').first()).toBeVisible()
  await page.setViewportSize({ width: 375, height: 812 })
  await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  await page.screenshot({
    path: test.info().outputPath('summary-phone.png'),
    fullPage: true,
    animations: 'disabled',
  })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  await page.getByRole('button', { name: 'Clear' }).click()
  await expect(insights).toHaveCount(0)
  await expect(generate).toBeDisabled()
  expect(external).toEqual([])
})

test('uses uploaded text, shows progress and explains generation errors', async ({ page }) => {
  await page.goto('/dashboard')
  await page.locator('input[type=file]').setInputFiles({
    name: 'Water.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from(source),
  })
  await page.route('**/api/summarize', async (route) => {
    expect(route.request().postDataJSON().title).toBe('Water')
    await expect(page.getByRole('status')).toContainText('Summarizing locally')
    await expect(page.getByRole('button', { name: 'Generating…' })).toBeDisabled()
    await route.fulfill({ status: 422, json: { detail: 'Check the source.' } })
  })
  await page.getByRole('button', { name: 'Generate Summary' }).click()
  await expect(page.getByRole('alert')).toContainText('Check the source.')
  await page.unroute('**/api/summarize')
  await page.getByRole('button', { name: 'Generate Summary' }).click()
  await expect(page.getByRole('heading', { name: 'Generated Summary' })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
})
