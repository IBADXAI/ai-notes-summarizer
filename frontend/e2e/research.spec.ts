import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import AxeBuilder from '@axe-core/playwright'

test('inspect the recorded equal-budget comparison, missed paraphrases and source lines', async ({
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
  const study = page.getByRole('region', { name: 'Learning experiments' })
  await expect(study).toContainText('42.3%')
  await expect(study).toContainText('35.1%')
  await study.getByRole('combobox', { name: 'Teaching example' }).selectOption('1')
  await expect(study.locator('caption')).toHaveText('Relational databases')
  await study.getByText('Source, priorities and reference summary').click()
  await expect(study).toContainText('foreign key references')
  await study.getByRole('button', { name: 'Paraphrases' }).click()
  await expect(study).toContainText('Recall@3 25%')
  await expect(study).toContainText('Retrieved in rank order · No result')
  await study.getByRole('combobox', { name: 'Inspect query' }).selectOption('1')
  await expect(study).toContainText('Expected lines · 8')
  await study.getByText('Source, priorities and reference summary').click()
  await study.getByRole('button', { name: 'Mean across lectures' }).click()
  await study.screenshot({ path: test.info().outputPath('research.png'), animations: 'disabled' })
  const audit = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(audit.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([])
  await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  await page.setViewportSize({ width: 375, height: 812 })
  await study.screenshot({
    path: test.info().outputPath('research-phone.png'),
    animations: 'disabled',
  })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  expect(outside).toEqual([])
})
