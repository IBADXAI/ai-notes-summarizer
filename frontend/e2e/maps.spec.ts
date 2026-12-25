import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'

test('private maps, accessible exploration, correction, rejection and evidence-controlled SVG', async ({
  page,
}) => {
  test.setTimeout(60000)
  page.setDefaultTimeout(10000)
  const outside: string[] = []
  page.on('request', (r) => {
    if (new URL(r.url()).origin !== 'http://127.0.0.1:5174') outside.push(r.url())
  })
  const api = page.request
  await api.post('/api/auth/register', {
    data: { email: randomUUID() + '@example.com', password: 'test-password' },
  })
  for (const [title, text] of [
    [
      'Statistics',
      'Probability is a measure of uncertain events. Variance is the average squared deviation. Variance and probability appear in many applications.',
    ],
    [
      'Machine learning',
      'Bayesian networks are models of uncertain events. Classification is a technique for predicting categories. Classification requires probability.',
    ],
  ]) {
    const book = await (await api.post('/api/notebooks', { data: { title } })).json()
    const response = await api.post('/api/notebooks/' + book.id + '/sources', {
      multipart: {
        retain: 'true',
        file: { name: title + '.txt', mimeType: 'text/plain', buffer: Buffer.from(text) },
      },
    })
    expect(response.status()).toBe(201)
  }
  const tab = page.getByRole('tab', { name: 'Knowledge Maps' })
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const click = (name: string) => button(name).click()
  async function open() {
    await tab.click()
    await page.getByLabel('Statistics', { exact: true }).check()
    await page.getByLabel('Machine learning', { exact: true }).check()
    await click('Build map')
    await expect(page.getByText('4 concepts found.')).toBeVisible()
  }
  await page.goto('/dashboard')
  await open()
  const outline = page.getByRole('group', { name: 'Topic outline' })
  const map = page.getByRole('group', { name: 'Interactive concept diagram' })
  const graph = page.locator('.map-source')
  await map.getByRole('button', { name: /Classification/ }).press('Enter')
  await expect(graph).toContainText('predicting categories')
  await outline.getByText('Probability').press('Space')
  await expect(graph).toContainText('uncertain events')
  const audit = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(audit.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([])
  await page.screenshot({
    path: test.info().outputPath('maps.png'),
    fullPage: true,
    animations: 'disabled',
  })
  const view = page.getByRole('combobox', { name: 'Map view' })
  await view.selectOption('tree')
  await expect(map.getByText('My notebooks')).toBeVisible()
  await view.selectOption('depth')
  await page.getByRole('slider', { name: 'Orbit' }).press('ArrowRight')
  await click('Zoom in')
  await expect(button('Reset map view · 120%')).toHaveText('120%')
  await click('Reset map view · 120%')
  await view.selectOption('graph')
  await page.getByLabel('Search concepts').fill('variance')
  await expect(outline.getByRole('button')).toHaveCount(1)
  await page.getByLabel('Search concepts').clear()
  await click('Probability')
  const link = page
    .locator('.knowledge details')
    .filter({ hasText: 'Bayesian networks · Inferred' })
  await link.locator('summary').click()
  await click('Correct')
  await page.getByLabel('Describe the connection').fill('Compare <notes> & examples')
  await click('Save correction')
  await expect(page.getByText('Connection corrected.')).toBeVisible()
  const download = async () => {
    const item = page.waitForEvent('download')
    await click('Download SVG')
    return readFile(await (await item).path(), 'utf8')
  }
  const first = await download()
  expect(first).toContain('Compare &lt;notes&gt; &amp; examples')
  expect(first).not.toContain('Statistics.txt')
  await page.getByLabel('Include passages and references').check()
  const included = await download()
  expect(included).toContain('Statistics.txt')
  expect(included).toContain('Classification requires probability.')
  expect(
    await page.evaluate(
      (xml) =>
        new DOMParser()
          .parseFromString(xml, 'image/svg+xml')
          .querySelectorAll('parsererror,script,foreignObject').length,
      included,
    ),
  ).toBe(0)
  await link.locator('summary').click()
  await expect(link).toContainText('Student correction')
  await click('Reject')
  await expect(map.getByText('Bayesian networks')).toHaveCount(0)
  await page.reload()
  await open()
  await expect(map.getByText('Bayesian networks')).toHaveCount(0)
  await page.getByText('Rejected links (1)').click()
  await click('Restore connection')
  await expect(map.getByText('Bayesian networks')).toBeVisible()
  await click('Switch to dark mode')
  await page.setViewportSize({ width: 375, height: 812 })
  await view.selectOption('tree')
  await page.screenshot({
    path: test.info().outputPath('maps-phone.png'),
    fullPage: true,
    animations: 'disabled',
  })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  expect(outside).toEqual([])
})
