import { expect, test, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const click = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true }).click()
const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true })

test('academic study journey on a loopback-only browser', async ({ page, baseURL }) => {
  test.setTimeout(120_000)
  page.setDefaultTimeout(12_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const outside: string[] = []
  await page.route('**/*', (r) => {
    const origin = new URL(r.request().url()).origin
    if (origin === baseURL) return r.continue()
    outside.push(origin)
    return r.abort()
  })
  const email = randomUUID() + '@example.com'
  const password = 'Test password'
  await page.goto('/signup')
  await page.getByLabel('Full name').fill('Demo Student')
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await click(page, 'Create account')
  await expect(tab(page, 'Dashboard')).toBeVisible()
  await expect(
    page
      .getByRole('tablist', { name: 'Study workspace' })
      .getByRole('tab')
      .filter({ hasText: /Viva|Exchange|Insights|Exam Intelligence|Content Studio/ }),
  ).toHaveCount(0)
  for (const name of ['Dashboard', 'My Documents', 'AI Summarizer', 'Ask Nukta', 'Study Tools'])
    await expect(tab(page, name)).toBeVisible()
  await click(page, 'Upload documents')
  await click(page, 'New notebook')
  await page.getByLabel('Notebook title').fill('Applied ML')
  await page.getByLabel('Subject').fill('Data science')
  await click(page, 'Create notebook')
  await click(page, /^Open .*Applied ML/)
  await page
    .getByLabel('Source files')
    .setInputFiles(['Foundations.txt', 'Syllabus.txt'].map((f) => resolve('../examples', f)))
  await page.getByLabel(/Keep filenames/).check()
  await click(page, 'Import sources')
  await expect(page.getByText(/· Imported/)).toHaveCount(2)
  await click(page, 'Dismiss')
  await click(page, /^Foundations\.txt/)
  await expect(page.getByRole('dialog')).toContainText(
    'Regression is a way to predict a numerical value.',
  )
  await page.keyboard.press('Escape')
  await page.getByLabel('Select Foundations.txt').check()
  await click(page, 'Prepare summary')
  await expect(tab(page, 'AI Summarizer')).toHaveAttribute('aria-selected', 'true')
  await click(page, 'Short')
  await click(page, 'Generate Summary')
  await expect(page.getByRole('heading', { name: 'Generated Summary' })).toBeVisible()
  await click(page, 'Save Summary')
  await expect(page.getByRole('button', { name: 'Saved to history' })).toBeVisible()
  await page.getByText('Review coverage & repair summary', { exact: true }).click()
  await page
    .getByLabel('Outline topics, one per line')
    .fill('Regression\nClassification\nBayesian networks')
  await click(page, 'Check coverage')
  await expect(page.getByText('Missing from supplied material').first()).toBeVisible()
  await page.getByRole('button', { name: 'Restore', exact: true }).first().click()
  await expect(page.getByRole('heading', { name: 'Revision draft' })).toBeVisible()

  await click(page, 'Smart Adaptive Summary')
  await page.getByLabel('Topic 1', { exact: true }).fill('Classification')
  await page.getByLabel('Important for my course').check()
  await page.getByLabel('Study minutes').fill('0.2')
  await click(page, 'Generate adaptive summary')
  await expect(page.getByRole('region', { name: 'Topic priorities' })).toContainText(
    'Classification',
  )
  await expect(page.getByRole('button', { name: 'Save Summary' })).toBeVisible()
  const download = page.waitForEvent('download')
  await click(page, 'Export PDF')
  expect((await readFile(await (await download).path())).toString('ascii', 0, 4)).toBe('%PDF')
  for (const format of ['DOCX', 'TXT']) {
    const pending = page.waitForEvent('download')
    await click(page, 'Export ' + format)
    const bytes = await readFile(await (await pending).path())
    if (format === 'DOCX') expect(bytes.toString('ascii', 0, 2)).toBe('PK')
    else expect(bytes.toString('utf8')).toContain('Adaptive revision')
  }

  await tab(page, 'Ask Nukta').click()
  await page.getByLabel('Foundations.txt', { exact: true }).check()
  await page.getByLabel('Your question').fill('What is regression?')
  await click(page, 'Ask')
  await click(page, 'Foundations.txt · Paragraph 2')
  await expect(page.getByRole('dialog').locator('mark')).toHaveText(
    'Regression is a way to predict a numerical value.',
  )
  await page.keyboard.press('Escape')
  await click(page, 'Save as note')
  await expect(page.getByText('Saved to My Library')).toBeVisible()
  await page.getByLabel('Ask a follow-up').fill('What is photosynthesis?')
  await click(page, 'Ask')
  await expect(page.getByText(/Insufficient evidence/)).toBeVisible()

  await tab(page, 'Study Tools').click()
  await page.getByLabel('Foundations.txt', { exact: true }).check()
  await page.getByLabel(/Save this quiz/).check()
  await click(page, 'Generate MCQ quiz')
  const quiz = page.getByRole('region', { name: 'Practice quiz', exact: true })
  const progress = quiz.getByRole('progressbar')
  await expect(progress).toBeVisible()
  const total = Number(await progress.getAttribute('max'))
  expect(total).toBeGreaterThan(1)
  for (let i = 0; i < total; i++) {
    await expect(progress).toHaveAttribute('value', String(i))
    await quiz.getByRole('radio').first().check()
    await click(page, 'Submit answer')
  }
  await expect(quiz.getByText(new RegExp('correct from ' + total + ' attempts'))).toBeVisible()
  await click(page, 'Flashcards')
  await click(page, 'Create a card')
  await page.getByLabel('Front', { exact: true }).fill('Feature')
  await page.getByLabel('Back', { exact: true }).fill('A measurable input to a model.')
  await click(page, 'Save card')
  await click(page, 'Review due cards')
  const card = page.getByRole('dialog').locator('.card-flip')
  await expect(card).toBeVisible()
  await card.click()
  await click(page, 'Good')
  await expect(page.getByText('Session complete')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByLabel('Generate cards from').selectOption({ label: 'Foundations.txt' })
  await click(page, 'Add cards')
  await expect(page.getByText(/Added \d+ cards?\./)).toBeVisible()

  if (process.env.NUKTA_VERIFY_AUDIO === '1') await expect(tab(page, 'Audio Notes')).toBeVisible()
  if (await tab(page, 'Audio Notes').count()) {
    await tab(page, 'Audio Notes').click()
    await page.getByLabel('Saved summary').selectOption({ label: 'Applied ML' })
    await click(page, 'Generate MP3')
    const audio = page.locator('audio')
    await expect(audio).toBeVisible({ timeout: 45000 })
    await expect
      .poll(() => audio.evaluate((el) => (el as HTMLAudioElement).duration), { timeout: 10000 })
      .toBeGreaterThan(0)
    await audio.evaluate((el) => (el as HTMLAudioElement).play())
    await expect
      .poll(() => audio.evaluate((el) => (el as HTMLAudioElement).currentTime))
      .toBeGreaterThan(0)
    await audio.evaluate((el) => (el as HTMLAudioElement).pause())
    const mp3 = page.waitForEvent('download')
    await page.getByRole('link', { name: 'Download MP3' }).click()
    expect((await mp3).suggestedFilename()).toBe('nukta-summary.mp3')
  }

  await tab(page, 'Dashboard').click()
  const recent = page
    .getByRole('tabpanel', { name: 'Dashboard' })
    .getByRole('listitem')
    .filter({ hasText: 'Foundations.txt' })
  await expect(recent).toBeVisible()
  await page.screenshot({ path: test.info().outputPath('academic-v1-desktop.png'), animations: 'disabled' })
  await page.setViewportSize({ width: 375, height: 812 })
  await click(page, 'Switch to dark mode')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  for (const control of await page.getByRole('tab').all()) await expect(control).toBeInViewport()
  await page.screenshot({ path: test.info().outputPath('academic-v1-phone.png'), animations: 'disabled' })
  await click(page, 'Log out')
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await click(page, 'Log in')
  await expect(recent).toBeVisible()
  await tab(page, 'My Documents').click()
  await click(page, /^Open .*Applied ML/)
  await page.getByLabel('Select Syllabus.txt').check()
  await click(page, 'Remove')
  await click(page, 'Confirm removal')
  await expect(page.getByLabel('Select Syllabus.txt')).toHaveCount(0)
  expect(outside).toEqual([])
})
