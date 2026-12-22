import { expect, test, type Page } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { readingTime, studyStats, summaryWords } from '../src/metrics'
import type { Note, Result } from '../src/useSavedNotes'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const library = (page: Page) => page.getByRole('tab', { name: /My Library/ })
const shot = (page: Page, name: string, fullPage = false) =>
  page.screenshot({ path: test.info().outputPath(name + '.png'), animations: 'disabled', fullPage })

test('word counts omit formatting and saved stats handle missing data', () => {
  const one = {
    style: 'structured_headings',
    content: '## Overview\nHello world\n\n## Key details\nThird word',
    source_word_count: 20,
    compression_ratio: 0.2,
  } as Note
  const two = {
    style: 'bullet_points',
    content: '- First line\n- Second line',
    source_word_count: 10,
    compression_ratio: 0.4,
  } as Note
  expect(summaryWords(one)).toBe(4)
  expect(summaryWords(two)).toBe(4)
  const stats = studyStats([
    one,
    two,
    { content: 'Legacy note', source_word_count: null, compression_ratio: null } as Note,
  ])
  expect(stats.retained).toBeCloseTo(0.3)
  expect(stats).toMatchObject({ count: 3, words: 30, saved: 22, recorded: 2 })
  expect(readingTime(stats.saved)).toBe('7s')
  expect(readingTime(250)).toBe('1m 15s')
  expect(studyStats([]).retained).toBeNull()
})

async function register(page: Page) {
  const warnings: string[] = []
  const remote: string[] = []
  page.on('console', (msg) => {
    if (['error', 'warning'].includes(msg.type())) warnings.push(msg.text())
  })
  page.on('pageerror', (error) => warnings.push(error.message))
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (url.hostname !== '127.0.0.1' && !['data:', 'blob:'].includes(url.protocol))
      remote.push(url.origin)
  })
  const account = await page.request.post('/api/auth/register', {
    data: {
      name: 'Alex Morgan',
      email: randomUUID().slice(0, 8) + '@example.com',
      password: 'Test passphrase',
    },
  })
  expect(account.status()).toBe(201)
  return () => {
    expect(warnings).toEqual([])
    expect(remote).toEqual([])
  }
}

test('sample through API, analytics, study session, saved snippet, rename and library actions', async ({
  page,
}) => {
  test.setTimeout(90000)
  page.setDefaultTimeout(8000)
  const verify = await register(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/dashboard')
  await button(page, 'Paste text').click()
  const editor = page.getByLabel('Paste your notes')
  await editor.fill('Private unsaved draft')
  await button(page, 'Try Sample Notes').click()
  await button(page, 'Restore my notes').click()
  await expect(editor).toHaveValue('Private unsaved draft')
  await button(page, 'Try Sample Notes').click()
  await button(page, 'Expand source').click()
  await expect(page.getByRole('dialog')).toContainText('Machine Learning')
  await page.keyboard.press('Escape')
  const response = page.waitForResponse('**/api/summarize')
  await button(page, 'Generate Summary').click()
  const result = await response
  const data = (await result.json()) as Result
  expect(result.request().postDataJSON().text).toContain('Clustering')
  expect(data.engine_used).toBe('extractive')
  expect(data.key_terms.length).toBeGreaterThan(1)
  const stats = page.getByRole('complementary', { name: 'Summary statistics' })
  const words = data.summary.replace(/^- /gm, '').split(/\s+/).length
  await expect(stats).toContainText(words + ' words')
  const reduction =
    ((1 - data.compression_ratio) * 100).toLocaleString(undefined, { maximumFractionDigits: 1 }) +
    '%'
  await expect(stats).toContainText(reduction + ' shorter')
  await shot(page, 'results')
  await button(page, 'Compare with source').click()
  await expect(page.getByRole('dialog')).toContainText('Full source')
  await expect(page.getByRole('dialog')).toContainText('future houses')
  await page.keyboard.press('Escape')
  await button(page, 'Study flashcards').click()
  const card = page.locator('.card-flip')
  await expect(card).toBeFocused()
  await page.keyboard.press('Space')
  await expect(card).toHaveAttribute('aria-pressed', 'true')
  await expect(card).toContainText(data.key_terms[0].definition)
  await shot(page, 'definition')
  await page.keyboard.press('ArrowRight')
  await expect(card).toContainText('Card 2')
  await page.keyboard.press('ArrowLeft')
  await expect(card).toContainText('Card 1')
  await button(page, 'Review again').click()
  await expect(card).toContainText('Card 2')
  await button(page, 'Shuffle').click()
  await expect(card).toContainText('Card 1')
  for (const _term of data.key_terms) await button(page, 'Mark as learned').click()
  await expect(page.getByText('Session complete')).toBeVisible()
  await button(page, 'Restart session').click()
  await expect(card).toContainText(data.key_terms[0].term)
  await page.keyboard.press('Escape')
  await button(page, 'Save Summary').click()
  await expect(button(page, 'Saved to history')).toBeDisabled()
  await expect(page.locator('.statistics')).toContainText(reduction)
  await library(page).click()
  await page.getByRole('button', { name: /^Open Machine/ }).click()
  await button(page, 'Rename').click()
  await page.getByRole('dialog').getByLabel('Summary title').fill('Learning models')
  await button(page, 'Save title').click()
  await expect(page.getByRole('dialog')).toHaveAccessibleName('Learning models')
  await button(page, 'Compare with source').click()
  const comparison = page.getByRole('dialog', { name: 'Compare with source' })
  await expect(comparison).toContainText('Source snippet')
  await expect(comparison.locator('.reader')).not.toContainText('future houses')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveAccessibleName('Learning models')
  await button(page, 'Study flashcards').click()
  await expect(card).toBeVisible()
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await button(page, 'Download Learning models').click()
  const download = page.waitForEvent('download')
  await button(page, 'Export TXT').click()
  expect((await download).suggestedFilename()).toBe('Learning models.txt')
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 390, height: 844 })
  await button(page, 'Switch to dark mode').click()
  await button(page, 'Study flashcards for Learning models').click()
  await expect(card).toBeVisible()
  await shot(page, 'cards-phone')
  await card.click()
  await expect(card).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')
  verify()
})

test('sorting, grid, no terms, compact navigation and recorded evaluation', async ({ page }) => {
  const verify = await register(page)
  for (const title of ['Biology seminar', 'Algebra tutorial', 'Design principles']) {
    const res = await page.request.post('/api/summaries', {
      data: { title, content: 'A short note about ' + title.toLowerCase() + '.' },
    })
    expect(res.status()).toBe(201)
  }
  await page.goto('/dashboard')
  await button(page, 'Collapse sidebar').click()
  await library(page).click()
  await expect(page.locator('article').first()).toContainText('Design principles')
  const sort = page.getByLabel('Sort summaries')
  await sort.selectOption('oldest')
  await expect(page.locator('article').first()).toContainText('Biology seminar')
  await sort.selectOption('title')
  await button(page, 'Grid view').click()
  await expect(page.locator('article').first()).toContainText('Algebra tutorial')
  await button(page, 'Study flashcards for Biology seminar').click()
  await expect(page.getByRole('dialog')).toContainText('no source-backed terms')
  await page.keyboard.press('Escape')
  await button(page, 'Expand sidebar').click()
  await shot(page, 'library')
  await button(page, 'List view').click()
  await page.getByRole('tab', { name: 'How Nukta Works' }).click()
  await page.getByRole('button', { name: /Local AI/ }).click()
  await expect(page.locator('.stage')).toContainText('TF-IDF')
  await button(page, 'Next stage').click()
  await expect(page.locator('.stage')).toContainText('Compression ratio')
  const evaluation = page.getByRole('region', { name: 'Model evaluation' })
  for (const text of [
    '300 benchmark records · 5 evaluated',
    '0.2516',
    '0.0876',
    '0.1566',
    '37.34%',
  ]) {
    await expect(evaluation).toContainText(text)
  }
  await page.evaluate(() => window.scrollTo(0, 0))
  await shot(page, 'pipeline', true)
  await page.getByLabel('Evaluation sample').selectOption({ index: 1 })
  await expect(evaluation).toContainText('0.2456')
  await page.setViewportSize({ width: 375, height: 812 })
  await shot(page, 'pipeline-phone', true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  verify()
})

test('cancelling a pending request prevents stale results', async ({ page }) => {
  await register(page)
  await page.goto('/')
  await button(page, 'Try Sample Notes').click()
  await page.route('**/api/summarize', async (route) => {
    await button(page, 'Cancel').click()
    await route.continue().catch(() => undefined)
  })
  await button(page, 'Generate Summary').click()
  await expect(button(page, 'Generate Summary')).toBeEnabled()
  await expect(page.getByRole('region', { name: 'Generated Summary' })).toHaveCount(0)
})

test('workspace adapts to desktop, tablet and mobile, both themes, with local requests', async ({
  page,
}) => {
  test.setTimeout(60000)
  const verify = await register(page)
  await page.goto('/dashboard')
  await expect(page.getByText('No source text yet')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height] of [
    [1920, 1080],
    [1440, 900],
    [1366, 768],
    [1024, 768],
    [768, 1024],
    [390, 844],
    [375, 812],
  ]) {
    await page.setViewportSize({ width, height })
    await shot(page, 'workspace-' + width, true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await expect(button(page, 'Try Sample Notes')).toBeVisible()
    await expect(button(page, 'Generate Summary')).toBeDisabled()
  }
  await page.setViewportSize({ width: 1366, height: 768 })
  await button(page, 'Switch to dark mode').click()
  await shot(page, 'workspace-dark')
  await page.getByRole('tab', { name: 'My Library' }).click()
  await expect(page.getByText('No summaries yet')).toBeVisible()
  verify()
})
