import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import AxeBuilder from '@axe-core/playwright'

test('exam coverage separates lectures and past papers and restores private selections', async ({
  page,
}) => {
  test.setTimeout(60000)
  const external: string[] = []
  page.on('request', (r) => {
    if (new URL(r.url()).hostname !== '127.0.0.1') external.push(r.url())
  })
  const api = page.request
  await api.post('/api/auth/register', {
    data: { email: randomUUID() + '@example.com', password: 'test-password' },
  })
  const book = await (
    await api.post('/api/notebooks', { data: { title: 'Machine learning' } })
  ).json()
  const path = '/api/notebooks/' + book.id
  const roles = [
    [
      'Lecture.txt',
      'Regression is a way to predict a numerical value.\nClassification is a way to predict a category.',
      'lecture',
    ],
    ['Outline.txt', '1. Regression\n2. Classification\n3. Clustering', 'outline'],
    [
      'Paper.txt',
      'Explain regression [4 marks]\nCompare classification and regression (7 marks)',
      'past',
    ],
  ]
  for (const [name, text] of roles) {
    const result = await api.post(path + '/sources', {
      multipart: {
        retain: 'true',
        file: { name, mimeType: 'text/plain', buffer: Buffer.from(text) },
      },
    })
    expect(result.status()).toBe(201)
  }
  await page.goto('/dashboard')
  const tab = page.getByRole('tab', { name: 'Exam Intelligence' })
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await tab.click()
  for (const [name, , role] of roles) await page.getByLabel('Role for ' + name).selectOption(role)
  await click('Import outline topics')
  const syllabus = page.getByLabel('Syllabus topics')
  await expect(syllabus).toHaveValue('Regression\nClassification\nClustering')
  await syllabus.fill('* Models > Regression\nClassification\nClustering')
  await click('15 min')
  await page.getByLabel('Study days').fill('2')
  await page.getByLabel('Exam date').fill('2030-01-03')
  await click('Build revision plan')
  await expect(page.getByText('2 of 3 topics supported')).toBeVisible()
  await expect(page.getByText('Missing evidence')).toBeVisible()
  await expect(page.getByText('Day 1 · 8 min')).toBeVisible()
  const row = page.getByRole('row').filter({ hasText: 'Regression' }).first()
  await row.locator('summary').click()
  await expect(row.getByText(/4 explicit marks/)).toBeVisible()
  await row.getByRole('button', { name: /Lecture.txt/ }).click()
  await expect(page.getByRole('dialog').locator('mark')).toHaveText(
    'Regression is a way to predict a numerical value.',
  )
  await page.keyboard.press('Escape')
  await page.screenshot({
    path: test.info().outputPath('exam.png'),
    fullPage: true,
    animations: 'disabled',
  })
  const audit = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(audit.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([])
  await click('Save setup locally')
  await expect(page.getByText(/saved on this device/)).toBeVisible()
  await page.reload()
  await tab.click()
  await expect(syllabus).toHaveValue(/Models > Regression/)
  await click('Build revision plan')
  await expect(page.getByText('2 of 3 topics supported')).toBeVisible()
  await click('Switch to dark mode')
  await page.setViewportSize({ width: 375, height: 812 })
  await page.screenshot({
    path: test.info().outputPath('exam-phone.png'),
    fullPage: true,
    animations: 'disabled',
  })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  await click('Delete saved setup')
  await click('Confirm deletion')
  await expect(page.getByText(/Saved setup deleted/)).toBeVisible()
  expect(external).toEqual([])
})
