import { expect, test } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'

test('exports a draft, saves, finds, reopens, downloads and deletes a note locally', async ({
  page,
}) => {
  const source = [
    'A glacier is a moving mass of ice.',
    'A moraine is a collection of rocks transported by a glacier.',
    'Erosion is the removal of rock by moving ice.',
    'Deposition occurs when sediment is left behind.',
    'Meltwater flows into the river valley.',
    'A cirque is a bowl-shaped depression carved by glacial ice.',
  ].join(' ')
  const external: string[] = []
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.hostname === '127.0.0.1' || url.protocol === 'blob:') return route.continue()
    external.push(url.origin)
    await route.abort()
  })
  const account = await page.request.post('/api/auth/register', {
    data: {
      name: 'Alex Morgan',
      email: randomUUID().slice(0, 8) + '@example.com',
      password: 'Test password',
    },
  })
  expect(account.status()).toBe(201)
  await page.goto('/dashboard')
  await page.locator('input[type=file]').setInputFiles({
    name: 'Geography.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from(source),
  })
  await page.getByRole('button', { name: 'Generate Summary' }).click()
  const notice = 'AI Limitations & Factuality Notice'
  await expect(page.getByText(notice)).toBeVisible()
  const title = page.getByLabel('Summary title')
  await expect(title).toHaveValue('Geography')
  await title.fill('Glaciers and landforms')
  const workspace = page.getByRole('tab', { name: 'Home' })
  const history = page.getByRole('tab', { name: /Saved Notes History/ })
  await workspace.press('ArrowRight')
  await expect(history).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByText('No summaries yet')).toBeVisible()
  await history.press('ArrowLeft')
  await expect(title).toHaveValue('Glaciers and landforms')
  async function checkDownloads(id?: number) {
    const path = id ? '/api/summaries/' + id : '/api/summaries'
    for (const format of ['pdf', 'docx', 'txt']) {
      const download = page.waitForEvent('download')
      const request = page.waitForRequest(path + '/export/' + format)
      await page.getByRole('button', { name: 'Export ' + format.toUpperCase() }).click()
      expect((await request).method()).toBe(id ? 'GET' : 'POST')
      const file = await download
      expect(file.suggestedFilename()).toBe('Glaciers and landforms.' + format)
      const bytes = await readFile(await file.path())
      if (format === 'pdf') expect(bytes.toString('ascii', 0, 4)).toBe('%PDF')
      else if (format === 'docx') expect(bytes.toString('ascii', 0, 2)).toBe('PK')
      else expect(bytes.toString()).toContain('Key Takeaways')
    }
  }
  await checkDownloads()
  expect(await (await page.request.get('/api/summaries')).json()).toEqual([])
  await page.getByRole('button', { name: 'Save Summary' }).click()
  await expect(page.getByRole('button', { name: 'Saved to history' })).toBeDisabled()
  await page.screenshot({ path: test.info().outputPath('history-save.png'), fullPage: true })
  const rows = await (await page.request.get('/api/summaries')).json()
  expect(rows).toHaveLength(1)
  expect(rows[0]).toMatchObject({
    title: 'Glaciers and landforms',
    source_type: 'file',
    filename: 'Geography.txt',
    file_size: Buffer.byteLength(source),
    source_snippet: source,
    engine_used: 'extractive',
    length: 'medium',
    style: 'bullet_points',
    chunk_count: 1,
  })

  await page.reload()
  await history.click()
  const search = page.getByRole('searchbox', { name: 'Search saved notes' })
  await search.fill('unrelated')
  await expect(page.getByText('No matching notes')).toBeVisible()
  await search.fill('MORAINE')
  await page.getByRole('button', { name: 'Open Glaciers and landforms' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText(notice)).toBeVisible()
  await expect(dialog.locator('dt').first()).toBeVisible()
  await dialog.locator('summary').filter({ hasText: 'Geography.txt' }).click()
  await expect(dialog.getByText(source, { exact: true })).toBeVisible()
  await checkDownloads(rows[0].id)
  await page.setViewportSize({ width: 375, height: 812 })
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await dialog.evaluate((el) => {
    el.scrollTop = el.scrollHeight
  })
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeInViewport()
  await page.screenshot({ path: test.info().outputPath('history-phone.png') })
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  const remove = page.getByRole('button', { name: 'Delete Glaciers and landforms' })
  await remove.click()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await remove.click()
  await dialog.getByRole('button', { name: 'Delete note' }).click()
  await expect(dialog).toHaveCount(0)
  await search.clear()
  await expect(page.getByText('No summaries yet')).toBeVisible()
  expect((await page.request.get('/api/summaries/' + rows[0].id)).status()).toBe(404)
  expect(external).toEqual([])
})
