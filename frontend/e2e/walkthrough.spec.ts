import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import AxeBuilder from '@axe-core/playwright'

test('computed teaching example is interactive and separate from real learning data', async ({
  page,
}) => {
  page.setDefaultTimeout(10000)
  const outside: string[] = []
  page.on('request', (r) => {
    if (new URL(r.url()).origin !== 'http://127.0.0.1:5174') outside.push(r.url())
  })
  await page.request.post('/api/auth/register', {
    data: { email: randomUUID() + '@example.com', password: 'test-password' },
  })
  await page.goto('/dashboard')
  await page.getByRole('tab', { name: 'How Nukta Works' }).click()
  const lab = page.getByRole('region', { name: 'Guided example' })
  const click = (name: string) => lab.getByRole('button', { name, exact: true }).click()
  const output = lab.getByRole('article')
  await click('Run example')
  await expect(output).toContainText('example.txt')
  await click('Next step')
  await expect(output).toContainText('Unicode decoding')
  await expect(lab.getByRole('group', { name: 'Example steps' }).getByRole('button')).toHaveCount(
    14,
  )
  await click('8. Source retrieval')
  await expect(output).toContainText('Line 4 · Validation data guides')
  await click('10. Concept coverage')
  await expect(output).toContainText('Gradient clipping · Missing from supplied material')
  await click('13. Adaptive priority')
  await expect(output).toContainText('Priority = 0.7824')
  await lab.getByRole('combobox', { name: 'Example learner' }).selectOption('secure')
  await expect(output).toContainText('Priority = 0.5706')
  await lab.screenshot({ path: test.info().outputPath('example.png'), animations: 'disabled' })
  const audit = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(audit.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([])
  await click('Next step')
  await lab.getByRole('combobox', { name: 'Reading budget' }).selectOption('15')
  await expect(output).toContainText('nukta-selection-v1 · 15 words')
  await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  await page.setViewportSize({ width: 375, height: 812 })
  await lab.screenshot({
    path: test.info().outputPath('example-phone.png'),
    animations: 'disabled',
  })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  await click('Restart example')
  await click('Close example')
  await expect(output).toHaveCount(0)
  expect(await (await page.request.get('/api/summaries')).json()).toEqual([])
  expect(outside).toEqual([])
})
