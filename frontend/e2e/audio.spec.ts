import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import AxeBuilder from '@axe-core/playwright'

test('local speech, synchronized player, chapter downloads, resume and recording library', async ({
  page,
}) => {
  test.setTimeout(120000)
  page.setDefaultTimeout(10000)
  const outside: string[] = []
  page.on('request', (r) => {
    if (new URL(r.url()).hostname !== '127.0.0.1') outside.push(r.url())
  })
  const api = page.request
  await api.post('/api/auth/register', {
    data: { email: randomUUID() + '@example.com', password: 'test-password' },
  })
  const installed = await api.get('/api/audio/voices')
  test.skip(installed.status() === 503, 'Local desktop speech or optional FFmpeg missing')
  const voices = await installed.json()
  test.skip(voices.length < 2, 'Two installed desktop voices required')
  const book = await (
    await api.post('/api/notebooks', { data: { title: 'Learning systems' } })
  ).json()
  const path = '/api/notebooks/' + book.id
  for (const [name, text] of [
    ['Lecture.txt', 'Regression is a method for predicting numerical values.'],
    ['Lab.txt', 'Classification is a way to predict a category label.'],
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
  const tab = page.getByRole('tab', { name: 'Audio Studio' })
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await tab.click()
  await page.getByLabel('Lecture.txt', { exact: true }).check()
  await page.getByLabel('Lab.txt', { exact: true }).check()
  await page.getByLabel('Audio format').selectOption('podcast')
  await click('Prepare script')
  await expect(page.getByText(/words · About/)).toBeVisible()
  await page.getByLabel('Recording title').fill('My study podcast')
  await page.getByLabel(/Host · Lecture/).fill('Can we start with regression?')
  await page.getByLabel(/Save the MP3/).check()
  await page.screenshot({
    path: test.info().outputPath('studio.png'),
    fullPage: true,
    animations: 'disabled',
  })
  await click('Generate and save MP3')
  await expect(page.getByRole('heading', { name: 'My study podcast' })).toBeVisible({
    timeout: 65000,
  })
  const player = page.locator('audio')
  await expect.poll(() => player.evaluate((a: HTMLAudioElement) => a.duration)).toBeGreaterThan(5)
  const record = (await (await api.get('/api/audio')).json())[0]
  const url = '/api/audio/' + record.id
  const details = await (await api.get(url)).json()
  expect(details.chapters.length).toBe(2)
  expect(new Set(details.timeline.map((l: { voice: string }) => l.voice)).size).toBe(2)
  expect(details.timeline[0].edited).toBe(true)
  const today = new Date().toISOString().slice(0, 10)
  const listened = async () =>
    (await (await api.get('/api/insights?start=' + today + '&end=' + today)).json()).current
      .listening_ms
  const consent = page.getByLabel(/Save playback time/)
  await expect(consent).not.toBeChecked()
  expect(await listened()).toBe(0)
  await consent.check()
  await player.evaluate(async (a: HTMLAudioElement) => {
    await a.play()
    await new Promise((resolve) => setTimeout(resolve, 650))
    a.pause()
  })
  await expect.poll(listened).toBeGreaterThan(100)
  const measured = await listened()
  await page.getByRole('combobox', { name: 'Speed', exact: true }).selectOption('1.5')
  await expect.poll(() => player.evaluate((a: HTMLAudioElement) => a.playbackRate)).toBe(1.5)
  await click('Next chapter')
  await expect
    .poll(() => player.evaluate((a: HTMLAudioElement) => a.currentTime))
    .toBeCloseTo(details.chapters[1].start, 1)
  await click('Previous chapter')
  await page.getByRole('button', { name: /Classification is a way/ }).click()
  await expect
    .poll(async () => (await (await api.get(url)).json()).position)
    .toBeCloseTo(details.timeline[3].start, 1)
  const download = page.waitForEvent('download')
  expect(await listened()).toBe(measured)
  await page.getByText('Download MP3', { exact: true }).click()
  expect((await download).suggestedFilename()).toContain('.mp3')
  const audit = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(audit.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([])
  await page.screenshot({
    path: test.info().outputPath('player.png'),
    fullPage: true,
    animations: 'disabled',
  })
  await page.getByLabel('Recording name').fill('Final podcast')
  await click('Rename audio')
  await expect(page.getByRole('heading', { name: 'Final podcast' })).toBeVisible()
  await page.reload()
  await page.getByRole('tab', { name: 'My Library' }).click()
  await click('Final podcast')
  await expect
    .poll(() => player.evaluate((a: HTMLAudioElement) => a.currentTime))
    .toBeCloseTo(details.timeline[3].start, 1)
  await click('Switch to dark mode')
  await page.setViewportSize({ width: 375, height: 812 })
  await page.screenshot({
    path: test.info().outputPath('player-phone.png'),
    fullPage: true,
    animations: 'disabled',
  })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  await click('Delete audio')
  await click('Permanently delete recording')
  await expect(page.getByRole('heading', { name: /Audio Studio/ })).toBeVisible()
  expect((await api.get(url)).status()).toBe(404)
  expect(outside).toEqual([])
})
