import { expect, test, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const click = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true }).click()
const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true })

async function capture(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: test.info().outputPath(name + '.png'), animations: 'disabled' })
}

async function exportsFor(page: Page, mode: string, lines: string[]) {
  expect(lines.length).toBeGreaterThan(0)
  for (const format of ['pdf', 'docx', 'txt']) {
    const event = page.waitForEvent('download')
    await click(page, 'Export ' + format.toUpperCase())
    const download = await event
    expect(download.suggestedFilename()).toMatch(new RegExp('[.]' + format + '$'))
    const file = test.info().outputPath(mode + '.' + format)
    await download.saveAs(file)
    const content = await readFile(file)
    if (format === 'txt') {
      for (const line of lines) expect(content.toString()).toContain(line)
    } else {
      expect(content.subarray(0, 2).toString()).toBe(format === 'pdf' ? '%P' : 'PK')
    }
  }
}

test('workspace login rejects a wrong password and confirms the session', async ({ page }) => {
  const email = randomUUID() + '@example.com'
  const password = randomUUID() + ' '
  await page.goto('/dashboard')
  await expect(page.getByText(/Local workspace · [a-f0-9]{12}/)).toBeVisible()
  await page.screenshot({ path: test.info().outputPath('login.png'), animations: 'disabled' })
  await page.getByRole('link', { name: 'Sign up' }).click()
  await page.getByLabel('Full name').fill('Demo Student')
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await click(page, 'Create account')
  await click(page, 'I’ve saved my code')
  await click(page, 'Log out')
  await page.getByLabel('Email address').fill(email.toUpperCase())
  await page.getByLabel('Password', { exact: true }).fill(password.trim())
  await click(page, 'Log in')
  await expect(page.getByRole('alert')).toContainText('Incorrect email or password')
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByLabel(/Remember me/).check()
  await click(page, 'Log in')
  await expect(tab(page, 'Dashboard')).toBeVisible()
  await page.reload()
  await expect(tab(page, 'Dashboard')).toBeVisible()
  await click(page, 'Log out')
  await expect(page.getByRole('button', { name: 'Log in', exact: true })).toBeVisible()
})

test('offline recovery rotates the code and signs out the old session', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(60_000)
  const email = randomUUID() + '@example.com'
  const oldPassword = randomUUID()
  const newPassword = randomUUID()
  await page.goto('/signup')
  await expect(page.getByLabel('Full name')).toBeVisible()
  await capture(page, 'signup')
  await page.getByLabel('Full name').fill('Demo Student')
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(oldPassword)
  await click(page, 'Create account')
  const original = await page.getByLabel('Your recovery code', { exact: true }).innerText()
  await click(page, 'I’ve saved my code')
  await click(page, 'Recovery code')
  await page.getByLabel('Current password').fill('wrong')
  await click(page, 'Generate recovery code')
  await expect(page.getByRole('alert')).toContainText('current password')
  await page.getByLabel('Current password').fill(oldPassword)
  await click(page, 'Generate recovery code')
  const code = await page.getByLabel('Your recovery code', { exact: true }).innerText()
  await click(page, 'I’ve saved my code')
  const guest = await browser.newPage({ baseURL, reducedMotion: 'reduce' })
  try {
    await guest.goto('/login')
    await guest.getByRole('link', { name: 'Forgot password?' }).click()
    await guest.reload()
    await expect(guest.getByLabel('Recovery code')).toBeVisible()
    await capture(guest, 'reset')
    await guest.getByLabel('Email address').fill(email)
    await guest.getByLabel('Recovery code').fill(original)
    await guest.getByLabel('New password', { exact: true }).fill(newPassword)
    await guest.getByLabel('Confirm new password').fill(oldPassword)
    await click(guest, 'Reset password')
    await expect(guest.getByRole('alert')).toContainText('don’t match')
    await guest.getByLabel('Confirm new password').fill(newPassword)
    await click(guest, 'Reset password')
    await expect(guest.getByRole('alert')).toContainText('recovery code')
    await guest.getByLabel('Recovery code').fill(code)
    await click(guest, 'Reset password')
    await expect(guest.getByRole('heading', { name: /Password changed/ })).toBeVisible()
    await expect(guest.getByLabel('Your recovery code', { exact: true })).toBeVisible()
    await click(guest, 'Continue to login')
    await page.reload()
    await expect(page.getByRole('link', { name: 'Forgot password?' })).toBeVisible()
    await guest.getByLabel('Email address').fill(email)
    await guest.getByLabel('Password', { exact: true }).fill(oldPassword)
    await click(guest, 'Log in')
    await expect(guest.getByRole('alert')).toContainText('Incorrect email or password')
    await guest.getByLabel('Password', { exact: true }).fill(newPassword)
    await click(guest, 'Log in')
    await expect(tab(guest, 'Dashboard')).toBeVisible()
  } finally {
    await guest.close()
  }
})

test('academic study journey on a loopback-only browser', async ({ page, baseURL }) => {
  test.setTimeout(120_000)
  page.setDefaultTimeout(12_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const outside: string[] = []
  const pageErrors: string[] = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  await page.route('**/*', (r) => {
    const origin = new URL(r.request().url()).origin
    if (origin === baseURL) return r.continue()
    outside.push(origin)
    return r.abort()
  })
  const email = randomUUID() + '@example.com'
  const password = 'Test password'
  await page.goto('/signup')
  await expect(page.getByRole('heading', { name: /Create your account/ })).toBeVisible()
  await page.getByLabel('Full name').fill('Demo Student')
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await click(page, 'Create account')
  await click(page, 'I’ve saved my code')
  await expect(tab(page, 'Dashboard')).toBeVisible()
  await page.reload()
  await expect(tab(page, 'Dashboard')).toBeVisible()
  const tabs = page.getByRole('tablist', { name: 'Study workspace' }).getByRole('tab')
  const core = ['Dashboard', 'My Documents', 'AI Summarizer', 'Study Tools']
  for (const name of core) await expect(tab(page, name)).toBeVisible()
  await expect(page.locator('#ask-tab, #ask-panel, .ask-layout')).toHaveCount(0)
  await expect(page.getByRole('tabpanel', { name: 'Dashboard' })).not.toContainText(
    /ask a question/i,
  )
  await page.screenshot({ path: test.info().outputPath('home.png'), animations: 'disabled' })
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
  await capture(page, 'documents')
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
  await expect(page.getByText('Key Terms & Important Points')).toBeVisible()
  await click(page, 'Compare with source')
  await expect(page.getByRole('dialog')).toContainText(
    'Regression is a way to predict a numerical value.',
  )
  await page.keyboard.press('Escape')
  await click(page, 'Save Summary')
  await expect(page.getByRole('button', { name: 'Saved to history' })).toBeVisible()
  await expect(page.getByText('Review coverage & repair summary')).toHaveCount(0)
  await exportsFor(page, 'standard', await page.locator('.result .prose li').allInnerTexts())
  await page.locator('.result').evaluate((el) => el.scrollIntoView({ block: 'start' }))
  await capture(page, 'standard')
  await expect(page.getByText('Evaluation results')).toHaveCount(0)
  await click(page, 'Smart Adaptive Summary')
  await page.getByLabel('Topic 1', { exact: true }).fill('Classification')
  await page.getByLabel('Important for my course').check()
  await page.getByLabel('Study minutes').fill('0.2')
  await click(page, 'Generate adaptive summary')
  await expect(page.getByRole('region', { name: 'Topic priorities' })).toContainText(
    'Classification',
  )
  await expect(page.getByRole('button', { name: 'Save Summary' })).toBeVisible()
  const comparison = page.locator('.comparison-columns')
  await expect(comparison).toContainText('TF-IDF baseline · 40 words')
  await expect(comparison).toContainText('Adaptive · 40 words')
  await expect(comparison.locator('section').first()).not.toContainText('Classification')
  await expect(comparison.locator('section').last()).toContainText('Classification')
  await expect(comparison).toContainText('Classification is a way to predict a category.')
  await comparison.getByRole('button').first().click()
  await expect(page.getByRole('dialog').locator('mark')).not.toBeEmpty()
  await page.keyboard.press('Escape')
  await click(page, 'Save Summary')
  await expect(page.getByRole('button', { name: 'Saved to history' })).toBeVisible()
  await exportsFor(page, 'adaptive', ['Classification is a way to predict a category.'])
  await comparison.evaluate((el) =>
    window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 20),
  )
  await capture(page, 'adaptive')

  await page.setViewportSize({ width: 375, height: 812 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  await page.setViewportSize({ width: 1280, height: 1024 })
  await tab(page, 'Study Tools').click()
  await page.getByLabel('Foundations.txt', { exact: true }).check()
  await page.getByLabel(/Save this quiz/).check()
  await click(page, 'Generate MCQ quiz')
  const quiz = page.getByRole('region', { name: 'Practice quiz', exact: true })
  const progress = quiz.getByRole('progressbar')
  await expect(progress).toBeVisible()
  const total = Number(await progress.getAttribute('max'))
  expect(total).toBeGreaterThan(1)
  await page.evaluate(() => window.scrollTo(0, 0))
  await capture(page, 'quiz')
  for (let i = 0; i < total; i++) {
    await expect(progress).toHaveAttribute('value', String(i))
    const prompt = await quiz.locator('h3').innerText()
    const term = prompt.includes('numerical')
      ? 'Regression'
      : prompt.includes('category')
        ? 'Classification'
        : prompt.includes('measurable')
          ? 'feature'
          : 'label'
    await quiz.getByRole('radio', { name: term, exact: true }).check()
    await click(page, 'Submit answer')
  }
  await expect(
    quiz.getByText(new RegExp(total + ' correct from ' + total + ' attempts')),
  ).toBeVisible()
  await page.setViewportSize({ width: 1280, height: 720 })
  await click(page, 'Flashcards')
  await click(page, 'Create a card')
  await page.getByLabel('Front', { exact: true }).fill('Feature')
  await page.getByLabel('Back', { exact: true }).fill('A measurable input to a model.')
  await click(page, 'Save card')
  await click(page, 'Review due cards')
  const card = page.getByRole('dialog').locator('.card-flip')
  await expect(card).toBeVisible()
  await card.click()
  await expect(page.getByRole('button', { name: 'Good', exact: true })).toBeVisible()
  await capture(page, 'cards')
  await click(page, 'Good')
  await expect(page.getByText('Session complete')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByLabel('Generate cards from').selectOption({ label: 'Foundations.txt' })
  await click(page, 'Add cards')
  await expect(page.getByText(/Added [1-9]\d* cards?\./)).toBeVisible()

  if (process.env.NUKTA_VERIFY_AUDIO === '1') await expect(tab(page, 'Audio Notes')).toBeVisible()
  if (await tab(page, 'Audio Notes').count()) {
    await expect(tabs).toHaveText([...core, 'Audio Notes'])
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
    const download = await mp3
    expect(download.suggestedFilename()).toBe('nukta-summary.mp3')
    const bytes = await readFile(await download.path())
    expect(bytes.length).toBeGreaterThan(1000)
    expect(await audio.evaluate((el) => (el as HTMLAudioElement).duration)).toBeGreaterThan(1)
    await download.saveAs(test.info().outputPath('nukta-summary.mp3'))
    await capture(page, 'audio')
    await page.getByLabel('Saved summary').selectOption({ label: 'Applied ML · Adaptive revision' })
    await click(page, 'Generate MP3')
    await expect(audio).toBeVisible({ timeout: 45000 })
    await expect
      .poll(() => audio.evaluate((el) => (el as HTMLAudioElement).duration))
      .toBeGreaterThan(1)
  }

  await tab(page, 'Dashboard').click()
  const recent = page
    .getByRole('tabpanel', { name: 'Dashboard' })
    .getByRole('listitem')
    .filter({ hasText: 'Foundations.txt' })
  await expect(recent).toBeVisible()
  await recent.getByRole('button').click()
  await expect(page.getByRole('dialog')).toContainText(
    'Classification is a way to predict a category.',
  )
  await page.keyboard.press('Escape')
  await page.screenshot({
    path: test.info().outputPath('academic-v1-desktop.png'),
    animations: 'disabled',
  })
  await click(page, 'Switch to dark mode')
  await capture(page, 'dark-dashboard')
  await page.setViewportSize({ width: 375, height: 812 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  for (const control of await page.getByRole('tab').all()) await expect(control).toBeInViewport()
  await page.screenshot({
    path: test.info().outputPath('academic-v1-phone.png'),
    animations: 'disabled',
  })
  await click(page, 'Log out')
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await click(page, 'Log in')
  await expect(recent).toBeVisible()
  await click(page, 'Applied ML · Adaptive revision')
  await expect(page.getByRole('dialog')).toContainText(
    'Classification is a way to predict a category.',
  )
  await exportsFor(page, 'reopened', ['Classification is a way to predict a category.'])
  await page.keyboard.press('Escape')
  await tab(page, 'My Documents').click()
  await click(page, /^Open .*Applied ML/)
  await page.getByLabel('Select Syllabus.txt').check()
  await click(page, 'Remove')
  await click(page, 'Confirm removal')
  await expect(page.getByLabel('Select Syllabus.txt')).toHaveCount(0)
  expect(outside).toEqual([])
  expect(pageErrors).toEqual([])
})

test('paste, clean, preview, compare and download without saving the source', async ({ page }) => {
  await page.goto('/signup')
  await page.getByLabel('Full name').fill('Demo Student')
  await page.getByLabel('Email address').fill(randomUUID() + '@example.com')
  await page.getByLabel('Password', { exact: true }).fill(randomUUID())
  await click(page, 'Create account')
  await click(page, 'I’ve saved my code')
  await tab(page, 'AI Summarizer').click()
  await click(page, 'Preview text')
  await expect(page.getByRole('alert')).toContainText('readable text')
  await page
    .getByLabel('Or paste text')
    .fill('   Regression   is a way to predict a number.\n\n\nA label is a target value.   ')
  await click(page, 'Preview text')
  await expect(page.locator('.source-details .reader')).toHaveText(
    'Regression is a way to predict a number. A label is a target value.',
  )
  await click(page, 'Structured Headings')
  await click(page, 'Long')
  await click(page, 'Generate Summary')
  await expect(page.locator('.result .prose')).toContainText('Overview')
  await exportsFor(page, 'draft', [
    'Regression is a way to predict a number.',
    'A label is a target value.',
  ])
  await click(page, 'Save Summary')
  await expect(page.getByRole('button', { name: 'Saved to history' })).toBeVisible()
  await click(page, 'Smart Adaptive Summary')
  await page.getByLabel('Topic 1', { exact: true }).fill('Regression')
  await page.getByLabel('I need to review this').check()
  await click(page, 'Generate adaptive summary')
  await expect(page.locator('.comparison-columns')).toContainText('Source line 1')
  await tab(page, 'Dashboard').click()
  await expect(page.getByRole('button', { name: 'Pasted notes', exact: true })).toBeVisible()
  await expect(page.getByText('Upload a lecture to start.')).toBeVisible()
})

test('narrow auth pages fit both themes and preserve keyboard navigation', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const url of ['/login', '/signup', '/forgot-password']) {
    await page.goto(url)
    await expect(page.getByLabel('Email address')).toBeVisible()
    for (const mode of ['dark', 'light']) {
      await click(page, 'Switch to ' + mode + ' mode')
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
      await page.getByLabel('Email address').focus()
      await page.keyboard.press('Tab')
      expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe('BODY')
    }
  }
})

test('session retry recovers and an unavailable voice stays hidden', async ({ page }) => {
  await page.route('**/api/auth/session', (route) => route.abort(), { times: 1 })
  await page.goto('/login')
  await expect(page.getByRole('alert')).toContainText('START_NUKTA.bat')
  await click(page, 'Try again')
  await expect(page.getByRole('button', { name: 'Log in', exact: true })).toBeVisible()
  await page.route('**/api/academic/narrators', (route) => route.fulfill({ json: [] }))
  const voices = page.waitForResponse('**/api/academic/narrators')
  await page.goto('/signup')
  await page.getByLabel('Full name').fill('Local Student')
  await page.getByLabel('Email address').fill(randomUUID() + '@example.com')
  await page.getByLabel('Password', { exact: true }).fill('Another test password')
  await click(page, 'Create account')
  await click(page, 'I’ve saved my code')
  await voices
  await expect(page.getByRole('tab')).toHaveText([
    'Dashboard',
    'My Documents',
    'AI Summarizer',
    'Study Tools',
  ])
  await expect(tab(page, 'Audio Notes')).toHaveCount(0)
  await tab(page, 'My Documents').click()
  await expect(page.getByRole('button', { name: 'New notebook' })).toBeVisible()
})
