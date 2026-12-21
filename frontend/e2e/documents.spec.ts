import { expect, test } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'

test.beforeEach(async ({ page }) => {
  const registration = await page.request.post('/api/auth/register', {
    data: { name: 'Alex Morgan', email: randomUUID() + '@example.com', password: 'Test password' },
  })
  expect(registration.status()).toBe(201)
  await page.goto('/dashboard')
  await expect(page.getByRole('heading', { name: 'Source Text Preview' })).toBeVisible()
})

test('drag and drop, paste, copy, switch sources, and clear', async ({ page, context }) => {
  const text = page.getByRole('region', { name: 'Cleaned text' })
  const dropZone = page.getByRole('button', { name: /Browse files/ })
  const dataTransfer = await page.evaluateHandle(() => {
    const transfer = new DataTransfer()
    transfer.items.add(new File(['  First   page\fSecond\tpage  '], 'notes.txt'))
    return transfer
  })
  await dropZone.dispatchEvent('dragover', { dataTransfer })
  await dropZone.dispatchEvent('drop', { dataTransfer })
  await expect(text).toHaveText(/^First page\n\nSecond page$/)
  await expect(page.getByText('4 words')).toBeVisible()
  await expect(page.getByText('23 characters')).toBeVisible()

  await page.getByRole('button', { name: 'Paste text' }).click()
  const editor = page.getByRole('textbox', { name: 'Paste your notes' })
  await editor.fill('old text')
  await editor.fill('  Blue   moon\n\n\n🌙  ')
  await expect(text).toHaveText('Blue moon\n\n🌙')
  await expect(page.getByText('3 words')).toBeVisible()
  await expect(page.getByText('12 characters')).toBeVisible()
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.getByRole('button', { name: 'Copy' }).click()
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible()
  // Windows uses CRLF for text copied to the system clipboard.
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied.replaceAll('\r\n', '\n')).toBe('Blue moon\n\n🌙')

  await page.getByRole('button', { name: 'Clear' }).click()
  await expect(editor).toBeEmpty()
  await expect(page.getByText('0 words')).toBeVisible()
  await page.getByRole('button', { name: 'Upload file' }).click()
  await expect(text).toHaveText('First page\n\nSecond page')
  await page.getByRole('button', { name: 'Clear' }).click()
  await expect(page.getByText('No source text yet')).toBeVisible()
  await page.getByRole('tab', { name: /Saved Notes History/ }).click()
  await expect(page.getByText('No summaries yet')).toBeVisible()
})

test('replacing a DOCX with a multi-page PDF updates the preview and counts', async ({ page }) => {
  const pdf = test.info().outputPath('lecture.pdf')
  const docx = test.info().outputPath('meeting.docx')
  const python = process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python'
  // Build real documents with the project's Python dependencies, without binary fixtures.
  execFileSync('../backend/' + python, [
    '-c',
    `
import sys, pymupdf, docx
document = docx.Document()
document.add_paragraph("Group   meeting")
document.add_paragraph("Present the paper next week.")
document.save(sys.argv[1])
with pymupdf.open() as pdf:
    for number in range(1, 26):
        pdf.new_page().insert_text((72, 72), f"Lecture {number}")
    pdf.save(sys.argv[2])
`,
    docx,
    pdf,
  ])

  const picker = page.locator('input[type=file]')
  const text = page.getByRole('region', { name: 'Cleaned text' })
  await picker.setInputFiles(docx)
  await expect(text).toHaveText(/^Group meeting\nPresent the paper next week\.$/)
  await expect(page.getByText('7 words')).toBeVisible()
  await picker.setInputFiles(pdf)
  await expect(text).toHaveText(/^Lecture 1\n\nLecture 2\n[\s\S]*Lecture 25$/)
  await expect(page.getByText('50 words')).toBeVisible()
  expect(await text.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true)
})

test('file picker errors and a scrollable mobile preview', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  const picker = page.locator('input[type=file]')
  const error = page.getByRole('alert')
  await picker.setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from('x') })
  await expect(error).toContainText('Unsupported file type')
  await picker.setInputFiles({ name: 'empty.txt', mimeType: 'text/plain', buffer: Buffer.alloc(0) })
  await expect(error).toContainText('empty')
  await picker.setInputFiles({
    name: 'bad.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('bad'),
  })
  await expect(error).toContainText('Could not read this PDF')
  await picker.setInputFiles({
    name: 'Long lecture notes from a very interesting class today.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('A line of notes.\r\n'.repeat(200)),
  })
  const text = page.getByRole('region', { name: 'Cleaned text' })
  await expect(text).toBeVisible()
  await expect(error).toHaveCount(0)
  await expect(page.getByText('800 words')).toBeVisible()
  expect(await text.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
})
