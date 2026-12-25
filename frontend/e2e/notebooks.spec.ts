import { expect, test } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import AxeBuilder from '@axe-core/playwright'

test('private notebook, multi-file import, preview, selection, summary and removal', async ({
  page,
}) => {
  test.setTimeout(85000)
  const external: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).hostname !== '127.0.0.1') external.push(request.url())
  })
  const response = await page.request.post('/api/auth/register', {
    data: { name: 'Student', email: randomUUID() + '@example.com', password: 'Test password' },
  })
  expect(response.status()).toBe(201)
  await page.goto('/dashboard')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  const shot = async (name: string) => {
    await page.screenshot({
      path: test.info().outputPath(name + '.png'),
      fullPage: true,
      animations: 'disabled',
    })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
      page.viewportSize()!.width,
    )
  }
  await page.getByRole('tab', { name: 'My Notebooks' }).click()
  await click('New notebook')
  await page.getByLabel('Notebook title').fill('Machine Learning')
  await page.getByLabel('Subject').fill('Computer science')
  await page.getByLabel('Cover inscription').fill('CS 301')
  await page.getByLabel('Pin to the top').check()
  await click('Create notebook')
  await expect(page.getByText('CS 301')).toBeVisible()
  await shot('shelf')
  await click('Open CS 301 Machine Learning Computer science · 0 sources')
  await page.getByLabel('Source files').setInputFiles([
    {
      name: 'Week 1.md',
      mimeType: 'text/markdown',
      buffer: Buffer.from('# Regression\nRegression predicts a numerical value.'),
    },
    {
      name: 'Week 2.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Clustering groups observations by similarity.'),
    },
  ])
  await expect(page.getByRole('button', { name: 'Import sources' })).toBeDisabled()
  await page.getByLabel(/Keep filenames/).check()
  await click('Import sources')
  await expect(page.getByText(/· Imported/)).toHaveCount(2)
  await click('Dismiss')
  await page.getByRole('button', { name: /Week 1.md/ }).click()
  await page.getByLabel('Find in document').fill('numerical')
  await expect(page.getByText(/Paragraph 2/)).toBeVisible()
  await expect(page.getByText(/Paragraph 1/)).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByLabel('Find in document')).toHaveValue('')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByLabel('Select Week 1.md').check()
  await page.getByLabel('Select Week 2.txt').check()
  await click('Organize')
  await page.getByLabel('Folder', { exact: true }).fill('Lectures')
  await page.getByLabel('Tags, separated by commas').fill('review')
  await click('Apply changes')
  await expect(page.getByText(/#review/)).toHaveCount(2)
  await page.getByLabel('Select Week 1.md').check()
  await page.getByLabel('Select Week 2.txt').check()
  await shot('sources')
  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(axe.violations.map((v) => v.id)).toEqual([])
  await click('Switch to dark mode')
  await page.setViewportSize({ width: 375, height: 812 })
  await shot('sources-phone')
  await click('Prepare summary')
  await click('Generate Summary')
  await expect(page.getByRole('heading', { name: 'Generated Summary' })).toBeVisible()
  await click('Compare with source')
  await expect(page.getByRole('dialog')).toContainText('numerical')
  await expect(page.getByRole('dialog')).toContainText('Clustering')
  await page.keyboard.press('Escape')
  await page.reload()
  await page.getByRole('tab', { name: 'My Notebooks' }).click()
  await click('Open CS 301 Machine Learning Computer science · 2 sources')
  await expect(page.getByText(/#review/)).toHaveCount(2)
  await click('Add sample lecture')
  await page.getByLabel(/Keep filenames/).check()
  await click('Import sources')
  await expect(page.getByLabel('Select Machine Learning.txt')).toBeVisible()
  await click('All notebooks')
  await click('Delete')
  await click('Delete permanently')
  await expect(page.getByText('Start with one subject')).toBeVisible()
  expect(external).toEqual([])
})
