import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'

test('observed reports, subject filtering, comparison and clear learning history', async ({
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
  await page.goto('/dashboard')
  const tab = page.getByRole('tab', { name: 'Learning Insights' })
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await tab.click()
  await expect(page.getByText('No activity in these dates')).toBeVisible()
  const book = await (
    await api.post('/api/notebooks', {
      data: { title: 'Predictive models', subject: 'Statistics' },
    })
  ).json()
  const path = '/api/notebooks/' + book.id
  const source = await (
    await api.post(path + '/sources', {
      multipart: {
        retain: 'true',
        file: {
          name: 'topics.txt',
          mimeType: 'text/plain',
          buffer: Buffer.from(
            'Regression is a method for predicting a number.\nClassification is a method for predicting a category.',
          ),
        },
      },
    })
  ).json()
  const plan = {
    topics: ['Regression', 'Classification', 'Absent'],
    lectures: [source.id],
    minutes: 15,
    speed: 200,
  }
  expect((await api.put(path + '/exam', { data: plan })).ok()).toBeTruthy()
  const config = { plan, retain: true, kind: 'choice' }
  let q = await (await api.post(path + '/learn/start', { data: config })).json()
  for (let j = 0; j < 2; j++) {
    const result = await api.post(path + '/learn/answer', {
      data: { token: q.token, index: q.index, answer: 'Regression' },
    })
    expect(result.ok()).toBeTruthy()
    q = (await result.json()).active
  }
  for (const notebook of [false, true]) {
    const saved = await api.post('/api/summaries', {
      data: {
        title: 'A summary',
        content: 'Two words',
        source_type: notebook ? 'notebook' : 'paste',
        notebook_id: notebook ? book.id : null,
        source_word_count: 100,
        compression_ratio: 0.02,
      },
    })
    expect(saved.status()).toBe(201)
  }
  await click('Refresh')
  const card = (title: string) =>
    page.locator('.trend-cards>div').filter({ hasText: title }).locator('dd').first()
  await expect(card('Quiz accuracy')).toHaveText('50%')
  await expect(card('Saved summaries')).toHaveText('2')
  await page
    .getByRole('combobox', { name: 'Subject', exact: true })
    .selectOption({ label: 'Statistics' })
  await expect(card('Saved summaries')).toHaveText('1')
  await expect(card('Est. reading time saved')).toHaveText('29s')
  await expect(page.getByText(/2\/3 topics found/)).toBeVisible()
  const bars = page.getByRole('group', { name: 'Daily totals' }).getByRole('button')
  await expect(bars).toHaveCount(7)
  await bars.first().click()
  await expect(page.locator('.progress-report output')).toContainText('0 graded answers')
  await bars.last().click()
  await expect(page.locator('.progress-report output')).toContainText('2 graded answers')
  await page.screenshot({
    path: test.info().outputPath('insights.png'),
    fullPage: true,
    animations: 'disabled',
  })
  const audit = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(audit.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([])
  const download = page.waitForEvent('download')
  await click('Download report')
  const text = await readFile(await (await download).path(), 'utf-8')
  expect(text).toContain('Quiz accuracy · 50%')
  expect(text).toContain('Predictive models · Regression')
  expect(text).not.toContain('topics.txt')
  await click('Month to date')
  await expect(bars).toHaveCount(new Date().getUTCDate())
  await page.getByLabel(/Compare with the previous/).uncheck()
  await page.getByRole('combobox', { name: 'Chart measure' }).selectOption('summaries')
  await expect(page.locator('.progress-report output')).toContainText('1 saved summary')
  await click('Switch to dark mode')
  await page.setViewportSize({ width: 375, height: 812 })
  await page.screenshot({
    path: test.info().outputPath('insights-phone.png'),
    fullPage: true,
    animations: 'disabled',
  })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  await api.delete(path + '/learn')
  await click('Refresh')
  await expect(card('Quiz accuracy')).toHaveText('—')
  expect(outside).toEqual([])
})
