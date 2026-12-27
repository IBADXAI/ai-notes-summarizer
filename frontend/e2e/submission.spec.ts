import { expect, test } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

test('academic workspace from source import to graded practice and PDF export', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(90_000)
  const external: string[] = []
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.origin === baseURL) return route.continue()
    external.push(url.origin)
    return route.abort()
  })

  const button = (name: string | RegExp) => page.getByRole('button', { name, exact: true })
  const tab = (name: string | RegExp) => page.getByRole('tab', { name })
  await page.goto('/signup')
  await page.getByLabel('Full name').fill('Demo Student')
  await page.getByLabel('Email address').fill(randomUUID() + '@example.com')
  await page.getByLabel('Password', { exact: true }).fill('Test password')
  await button('Create account').click()
  await expect(tab('Home')).toBeVisible()
  await expect(tab('Viva')).toHaveCount(0)
  await expect(tab('Knowledge Exchange')).toHaveCount(0)

  await tab('My Notebooks').click()
  await button('New notebook').click()
  await page.getByLabel('Notebook title').fill('Applied ML')
  await page.getByLabel('Subject').fill('Data science')
  await button('Create notebook').click()
  await button(/^Open .*Applied ML/).click()
  const files = page.getByLabel('Source files')
  expect(await files.getAttribute('accept')).not.toContain('.wav')
  await files.setInputFiles(
    ['Foundations.txt', 'Syllabus.txt'].map((f) => resolve('../examples', f)),
  )
  await page.getByLabel(/Keep filenames/).check()
  await button('Import sources').click()
  await expect(page.getByText(/· Imported/)).toHaveCount(2)
  await button('Dismiss').click()
  await button(/^Foundations\.txt/).click()
  await expect(page.getByRole('dialog')).toContainText(
    'Regression is a way to predict a numerical value.',
  )
  await page.keyboard.press('Escape')

  await page.getByLabel('Select Foundations.txt').check()
  await button('Prepare summary').click()
  await button('Generate Summary').click()
  await expect(page.getByRole('heading', { name: 'Generated Summary' })).toBeVisible()
  await button('Save Summary').click()
  await expect(button('Saved to history')).toBeVisible()

  await tab('Ask Nukta').click()
  await expect(page.getByText('Try local Ollama ranking')).toHaveCount(0)
  await expect(page.getByText('Start recording', { exact: true })).toHaveCount(0)
  await page.getByLabel('Foundations.txt', { exact: true }).check()
  await button('What is Regression?').click()
  await button('Ask').click()
  await button('Foundations.txt · Paragraph 2').click()
  await expect(page.getByRole('dialog').locator('mark')).toHaveText(
    'Regression is a way to predict a numerical value.',
  )
  await page.keyboard.press('Escape')

  await tab('Exam Intelligence').click()
  await page.getByLabel('Role for Foundations.txt').selectOption('lecture')
  await page.getByLabel('Role for Syllabus.txt').selectOption('outline')
  await button('Import outline topics').click()
  await expect(page.getByLabel('Syllabus topics')).toHaveValue(/Bayesian networks/)
  await button('Build revision plan').click()
  await expect(page.getByText('2 of 3 topics supported')).toBeVisible()
  await expect(page.getByText('Missing evidence')).toBeVisible()
  await page.getByLabel('Question type').selectOption('short')
  await page.getByLabel(/Save this quiz/).check()
  await button('Start mock exam').click()
  const quiz = page.getByRole('region', { name: 'Mock examination' })
  await expect(quiz.getByText('Question 1 of 2')).toBeVisible()
  for (let i = 0; i < 2; i++) {
    const prompt = await quiz.locator('h3.whitespace-pre-line').innerText()
    const answer = prompt.includes('numerical value') ? 'Regression' : 'Classification'
    await page.getByLabel('Your answer').fill(answer)
    await button('Submit answer').click()
    if (i === 0) await expect(quiz.getByText('Question 2 of 2')).toBeVisible()
  }
  await expect(quiz.getByText(/2 correct from 2 attempts/)).toBeVisible()
  await page.screenshot({
    path: test.info().outputPath('academic-assessment.png'),
    animations: 'disabled',
  })

  await page.reload()
  await tab(/My Library/).click()
  await button(/^Open Applied ML/).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  const download = page.waitForEvent('download')
  await button('Export PDF').click()
  const pdf = await download
  expect(pdf.suggestedFilename()).toBe('Applied ML.pdf')
  expect((await readFile(await pdf.path())).toString('ascii', 0, 4)).toBe('%PDF')
  expect(external).toEqual([])
})
