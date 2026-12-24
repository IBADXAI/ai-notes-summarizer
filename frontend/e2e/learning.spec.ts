import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import AxeBuilder from '@axe-core/playwright'

test('timed quiz resumes without exposing feedback, grades and resets', async ({ page }) => {
  test.setTimeout(70000)
  const api = page.request
  const outside: string[] = []
  page.on('request', (r) => {
    if (new URL(r.url()).hostname !== '127.0.0.1') outside.push(r.url())
  })
  await api.post('/api/auth/register', {
    data: { email: randomUUID() + '@example.com', password: 'test-password' },
  })
  const book = await (
    await api.post('/api/notebooks', { data: { title: 'Machine learning' } })
  ).json()
  const path = '/api/notebooks/' + book.id
  const text =
    'Regression is a way to predict a numerical value.\nClassification is a way to predict a category.'
  const lecture = await (
    await api.post(path + '/sources', {
      multipart: {
        retain: 'true',
        file: { name: 'Lecture.txt', mimeType: 'text/plain', buffer: Buffer.from(text) },
      },
    })
  ).json()
  const put = await api.put(path + '/exam', {
    data: {
      lectures: [lecture.id],
      topics: ['Models > Regression', 'Models > Classification'],
      minutes: 15,
      speed: 200,
    },
  })
  expect(put.status()).toBe(204)
  const tab = page.getByRole('tab', { name: 'Exam Intelligence' })
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await page.goto('/dashboard')
  await tab.click()
  await click('Build revision plan')
  const quiz = page.getByRole('region', { name: 'Mock examination' })
  await page.getByLabel('Question type').selectOption('short')
  await page.getByLabel('Timed exam').check()
  await page.getByLabel('Time limit in minutes').fill('5')
  await page.getByLabel(/Save this quiz/).check()
  await click('Start mock exam')
  await expect(quiz.getByText('Question 1 of 2')).toBeVisible()
  await expect(page.getByRole('timer')).toBeVisible()
  await page.getByLabel('Your answer').fill('Regression')
  await page.getByLabel('Confidence').selectOption('5')
  await click('Submit answer')
  await expect(quiz.getByText('Question 2 of 2')).toBeVisible()
  await expect(quiz.getByText(/Correct|Incorrect/)).toHaveCount(0)
  await page.reload()
  await tab.click()
  await expect(quiz.getByText('Question 2 of 2')).toBeVisible()
  await page.screenshot({
    path: test.info().outputPath('quiz.png'),
    fullPage: true,
    animations: 'disabled',
  })
  const audit = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(audit.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([])
  await page.getByLabel('Your answer').fill('Wrong')
  await click('Submit answer')
  await expect(quiz.getByText(/1 correct from 2 attempts/)).toBeVisible()
  await quiz.getByText('Classification · Incorrect', { exact: true }).click()
  await expect(quiz.getByText('Answer · Classification').filter({ visible: true })).toBeVisible()
  await click('Build revision plan')
  await expect(page.getByRole('cell', { name: /Limited evidence/ })).toHaveCount(2)
  await quiz.getByText('Review learning history').click()
  await expect(quiz.getByText(/Revisit the cited passage/)).toBeVisible()
  await click('Switch to dark mode')
  await page.setViewportSize({ width: 375, height: 812 })
  await quiz.screenshot({
    path: test.info().outputPath('quiz-phone.png'),
    animations: 'disabled',
  })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  await click('Reset quiz history')
  await click('Confirm history reset')
  await expect(quiz.getByText(/Quiz history cleared/)).toBeVisible()
  await expect(page.getByText('Unassessed')).toHaveCount(2)
  await page.getByLabel('Question type').selectOption('choice')
  await page.getByLabel('Feedback').selectOption('instant')
  await page.getByLabel(/Save this quiz/).check()
  await click('Start mock exam')
  await quiz.getByLabel('Regression', { exact: true }).check()
  await click('Submit answer')
  await expect(quiz.getByText('Correct · Regression')).toBeVisible()
  await click('Cancel quiz')
  await click('Discard all responses')
  await expect(quiz.getByText(/Quiz discarded/)).toBeVisible()
  expect((await (await api.get(path + '/learn')).json()).topics).toEqual([])
  expect(outside).toEqual([])
})
