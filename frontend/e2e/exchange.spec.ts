import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import AxeBuilder from '@axe-core/playwright'

test.skip(process.env.VITE_NUKTA_EXPERIMENTAL !== '1', 'Deferred in the academic edition')

test('explicit approval, manual transfer, separate supplement, feedback and local withdrawal', async ({
  page,
}) => {
  test.setTimeout(60000)
  page.setDefaultTimeout(10000)
  const outside: string[] = []
  page.on('request', (r) => {
    if (new URL(r.url()).origin !== 'http://127.0.0.1:5174') outside.push(r.url())
  })
  const api = page.request
  const owner = { email: randomUUID() + '@example.com', password: 'test-password' }
  const receiver = { email: randomUUID() + '@example.com', password: 'test-password' }
  const tab = page.getByRole('tab', { name: 'Knowledge Exchange' })
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const click = (name: string) => button(name).click()
  const mode = page.getByRole('combobox', { name: 'Sharing option' })
  const input = (name: string) => page.getByRole('textbox', { name, exact: true })
  const open = async () => {
    await page.goto('/dashboard')
    await tab.click()
    await expect(mode).toBeEnabled()
  }
  async function setup(data: typeof owner, notes: string) {
    await api.post('/api/auth/register', { data })
    const book = await (
      await api.post('/api/notebooks', { data: { title: 'Private research' } })
    ).json()
    const response = await api.post('/api/notebooks/' + book.id + '/sources', {
      multipart: {
        retain: 'true',
        file: { name: 'private-notes.txt', mimeType: 'text/plain', buffer: Buffer.from(notes) },
      },
    })
    expect(response.status()).toBe(201)
    await open()
  }
  const quote = 'Regression predicts numerical outcomes. For example, a model can predict a price.'
  await setup(owner, quote + '\nMy private note with code CB-843.')
  await expect(mode).toHaveValue('private')
  await mode.selectOption('concept')
  await page
    .getByRole('combobox', { name: 'Source', exact: true })
    .selectOption({ label: 'private-notes.txt' })
  await page.getByRole('combobox', { name: 'Passage to copy' }).selectOption('0')
  await expect(input('Material to share')).toHaveValue(quote)
  await input('Topic').fill('Regression')
  await input('Subject').fill('Statistics')
  await input('Supporting reference').fill('Course handbook, page 6')
  await input('Material to share').fill(quote + ' Contact test@example.com')
  await click('Check and preview')
  await expect(page.getByText(/Remove these risks/)).toBeVisible()
  await expect(button('Approve pack')).toHaveCount(0)
  await input('Material to share').fill(quote)
  await click('Check and preview')
  await expect(button('Approve pack')).toBeDisabled()
  await page.getByLabel('I have permission', { exact: false }).check()
  await input('Supporting reference').fill('Course handbook, page 7')
  await expect(button('Approve pack')).toHaveCount(0)
  await click('Check and preview')
  await expect(page.getByLabel('I have permission', { exact: false })).not.toBeChecked()
  await page.getByLabel('I have permission', { exact: false }).check()
  await page.getByLabel('I checked the exact file', { exact: false }).check()
  const preview = await page.locator('.pack-preview pre').innerText()
  await page.screenshot({
    path: test.info().outputPath('exchange.png'),
    fullPage: true,
    animations: 'disabled',
  })
  const audit = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(audit.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([])
  await click('Approve pack')
  const entry = page.getByText('Regression · approved', { exact: true })
  await entry.click()
  const file = page.waitForEvent('download')
  await click('Download pack')
  const buffer = await readFile(await (await file).path())
  expect(buffer.toString()).toBe(preview)
  for (const privateValue of ['CB-843', owner.email, 'Private research', 'private-notes.txt'])
    expect(preview).not.toContain(privateValue)
  await setup(receiver, 'Numerical outcomes often include a price.')
  await mode.selectOption('read')
  const upload = page.getByLabel('Knowledge pack', { exact: true })
  await upload.setInputFiles({
    name: 'broken.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"extra":true}'),
  })
  await expect(page.getByRole('alert')).toContainText('Invalid Nukta pack')
  await upload.setInputFiles({ name: 'nukta-pack.json', mimeType: 'application/json', buffer })
  await expect(page.getByText(/This may fill a gap/)).toBeVisible()
  await expect(button('Accept supplement')).toBeDisabled()
  await page.getByLabel('I reviewed this item', { exact: false }).check()
  await click('Switch to dark mode')
  await page.setViewportSize({ width: 375, height: 812 })
  await page.screenshot({
    path: test.info().outputPath('exchange-phone.png'),
    fullPage: true,
    animations: 'disabled',
  })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  await click('Accept supplement')
  await page.getByText('Regression · accepted', { exact: true }).click()
  await click('Helpful')
  await expect(button('Helpful')).toHaveAttribute('aria-pressed', 'true')
  await api.post('/api/auth/login', { data: owner })
  await open()
  await entry.click()
  await expect(page.getByText(/1 contribution points?/)).toBeVisible()
  page.once('dialog', (dialog) => dialog.accept())
  await click('Revoke')
  await expect(page.getByText(/revoked · withdrawn/)).toBeVisible()
  await api.post('/api/auth/login', { data: receiver })
  await open()
  await expect(page.getByText(/accepted · withdrawn/)).toBeVisible()
  await expect(page.getByText(quote, { exact: true })).toHaveCount(0)
  expect(outside).toEqual([])
})
