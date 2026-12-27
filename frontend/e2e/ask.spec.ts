import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import AxeBuilder from '@axe-core/playwright'

test('selected sources, verified quote, follow-up, saved answer and conversation deletion', async ({
  page,
}) => {
  test.setTimeout(60000)
  const outside: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).hostname !== '127.0.0.1') outside.push(request.url())
  })
  const api = page.request
  await api.post('/api/auth/register', {
    data: { name: 'Student', email: randomUUID() + '@example.com', password: 'test-password' },
  })
  const book = await (
    await api.post('/api/notebooks', {
      data: { title: 'Learning systems', subject: 'Data science' },
    })
  ).json()
  const path = '/api/notebooks/' + book.id
  for (const [name, text] of [
    ['Lecture.txt', 'Regression is a way to predict a numerical value. Other content follows.'],
    ['Tutorial.txt', 'Classification is a way to predict a category.'],
  ]) {
    const result = await api.post(path + '/sources', {
      multipart: {
        retain: 'true',
        file: { name, mimeType: 'text/plain', buffer: Buffer.from(text) },
      },
    })
    expect(result.status()).toBe(201)
  }
  await page.goto('/dashboard')
  const tab = page.getByRole('tab', { name: 'Ask Nukta' })
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await tab.click()
  await page.getByLabel('Lecture.txt').check()
  await click('What is Regression?')
  await click('Ask')
  const citation = 'Lecture.txt · Paragraph 1'
  await click(citation)
  await expect(page.getByRole('dialog').locator('mark')).toHaveText(
    'Regression is a way to predict a numerical value.',
  )
  await page.keyboard.press('Escape')
  await click('Save as note')
  await expect(page.getByText('Saved to My Library')).toBeVisible()
  const today = new Date().toISOString().slice(0, 10)
  const insights = await api.get('/api/insights', {
    params: { start: today, end: today, subject: 'Data science' },
  })
  expect(insights.ok()).toBe(true)
  expect((await insights.json()).current.summaries).toBe(1)
  await page.screenshot({
    path: test.info().outputPath('ask.png'),
    fullPage: true,
    animations: 'disabled',
  })
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(result.violations.map((v) => v.id)).toEqual([])
  await page.getByLabel('Ask a follow-up').fill('What is classification?')
  await click('Ask')
  await expect(page.getByText(/Insufficient evidence/)).toBeVisible()
  await page.getByLabel('Tutorial.txt').check()
  await page.getByLabel('Your question').fill('Compare regression and classification')
  await click('Ask')
  await expect(page.getByText('Tutorial.txt · Paragraph 1')).toBeVisible()
  await click('Switch to dark mode')
  await page.setViewportSize({ width: 375, height: 812 })
  await page.screenshot({
    path: test.info().outputPath('ask-phone.png'),
    fullPage: true,
    animations: 'disabled',
  })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  await page.reload()
  await tab.click()
  await page.getByLabel('Conversations', { exact: true }).fill('classification')
  await click('Compare regression and classification')
  await expect(page.getByRole('button', { name: citation, exact: true })).toBeVisible()
  await click('Delete chat')
  await click('Confirm deletion')
  await expect(
    page.getByText('Compare regression and classification', { exact: true }),
  ).toHaveCount(0)
  expect(await (await api.get('/api/summaries')).json()).toHaveLength(1)
  expect(outside).toEqual([])
})
