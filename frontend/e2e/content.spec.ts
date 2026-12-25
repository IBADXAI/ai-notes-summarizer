import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import AxeBuilder from '@axe-core/playwright'

test('source-linked slides, chart, draft edits, downloads and saved versions', async ({ page }) => {
  const outside: string[] = []
  page.on('request', (r) => {
    if (new URL(r.url()).origin !== 'http://127.0.0.1:5174') outside.push(r.url())
  })
  const api = page.request
  await api.post('/api/auth/register', {
    data: { email: randomUUID() + '@example.com', password: 'test-password' },
  })
  const book = await (
    await api.post('/api/notebooks', { data: { title: 'Learning systems' } })
  ).json()
  const path = '/api/notebooks/' + book.id
  for (const [name, text] of [
    [
      'Lecture.txt',
      'Regression is a method for predicting numerical values. Classification is a method for predicting categories. Features are individual model inputs.',
    ],
    ['Results.csv', 'Model,Accuracy (%)\nModel A,72.5\nModel B,81\nModel C,77'],
  ]) {
    const response = await api.post(path + '/sources', {
      multipart: {
        retain: 'true',
        file: {
          name,
          mimeType: name.endsWith('.csv') ? 'text/csv' : 'text/plain',
          buffer: Buffer.from(text),
        },
      },
    })
    expect(response.status()).toBe(201)
  }
  await page.goto('/dashboard')
  const tab = page.getByRole('tab', { name: 'Content Studio' })
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  const input = (name: string) => page.getByRole('textbox', { name, exact: true })
  await tab.click()
  for (const name of ['Lecture.txt', 'Results.csv'])
    await page.getByLabel(name, { exact: true }).check()
  await page.getByLabel('Slide count').selectOption('10')
  await click('Prepare draft')
  await expect(page.getByRole('alert')).toContainText('Reduce the count')
  await page.getByLabel('Slide count').selectOption('5')
  await click('Prepare draft')
  await expect(page.locator('.paper-preview')).toContainText('72.5')
  await input('Title').fill('Model evaluation')
  await input('Course').fill('Machine learning')
  await input('Speaker notes').fill('Review the results.')
  await click('Save version')
  await expect(page.getByText('Saved version 1.')).toBeVisible()
  await page.screenshot({
    path: test.info().outputPath('content.png'),
    fullPage: true,
    animations: 'disabled',
  })
  const audit = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(audit.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([])
  const picker = page.getByRole('combobox', { name: 'Slide', exact: true })
  await picker.selectOption('-1')
  await expect(page.locator('.paper-preview')).toContainText('Machine learning')
  await picker.selectOption('3')
  await expect(page.locator('.paper-preview')).toContainText('References')
  await picker.selectOption('1')
  await input('Content').fill('A revised explanation.')
  page.once('dialog', (dialog) => dialog.dismiss())
  await page.getByRole('tab', { name: 'Home' }).click()
  await expect(input('Content')).toHaveValue('A revised explanation.')
  await click('Save version')
  await expect(page.getByText('Saved version 2.')).toBeVisible()
  const download = page.waitForEvent('download')
  await click('Download')
  expect((await download).suggestedFilename()).toBe('Model evaluation.pptx')
  await page.reload()
  await tab.click()
  await click('Model evaluation · v2')
  await picker.selectOption('1')
  await expect(input('Content')).toHaveValue('A revised explanation.')
  await click('Switch to dark mode')
  await page.setViewportSize({ width: 375, height: 812 })
  await page.screenshot({
    path: test.info().outputPath('content-phone.png'),
    fullPage: true,
    animations: 'disabled',
  })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  await click('Model evaluation · v1')
  await expect(page.locator('.paper-preview')).toContainText('72.5')
  await picker.selectOption('1')
  await expect(input('Content')).not.toHaveValue('A revised explanation.')
  page.once('dialog', (dialog) => dialog.accept())
  await click('Delete Model evaluation version 2')
  await expect(page.getByText('Model evaluation · v2')).toHaveCount(0)
  await click('New draft')
  await page.getByLabel('Lecture.txt', { exact: true }).check()
  await page.getByRole('combobox', { name: 'Material', exact: true }).selectOption('comparison')
  await click('Prepare draft')
  await page.getByLabel('Export format').selectOption('docx')
  const doc = page.waitForEvent('download')
  await click('Download')
  expect((await doc).suggestedFilename()).toMatch(/\.docx$/)
  expect(outside).toEqual([])
})
