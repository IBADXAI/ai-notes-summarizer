import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import AxeBuilder from '@axe-core/playwright'

test.skip(process.env.VITE_NUKTA_EXPERIMENTAL !== '1', 'Deferred in the academic edition')

test('viva adapts to omissions, explains, records disputes and resumes locally', async ({
  page,
}) => {
  test.setTimeout(50000)
  const requests: string[] = []
  page.on('request', (r) => {
    if (new URL(r.url()).hostname !== '127.0.0.1') requests.push(r.url())
  })
  const api = page.request
  await api.post('/api/auth/register', {
    data: { email: randomUUID() + '@example.com', password: 'test-password' },
  })
  const book = await (
    await api.post('/api/notebooks', { data: { title: 'Project defence' } })
  ).json()
  const path = '/api/notebooks/' + book.id
  const file = {
    name: 'research.py',
    mimeType: 'text/plain',
    buffer: Buffer.from(
      'def train(dataset, epochs):\n    return dataset\n\ndef evaluate(samples, accuracy):\n    return accuracy',
    ),
  }
  expect(
    (await api.post(path + '/sources', { multipart: { retain: 'true', file } })).status(),
  ).toBe(201)
  await page.goto('/dashboard')
  const tab = page.getByRole('tab', { name: 'Viva', exact: true })
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await tab.click()
  await page.getByLabel('research.py').check()
  await page.getByLabel('Practice focus').selectOption('project')
  await page.getByLabel('Question limit').fill('3')
  await page.getByLabel(/Save my answers/).check()
  await click('Start viva')
  await expect(page.getByText(/Walk through the code/)).toContainText('train')
  await page.getByLabel('Your response').fill('The function receives dataset.')
  await click('Assess answer')
  await expect(page.getByText(/Follow-up 2/)).toBeVisible()
  await expect(page.getByText('Missing · epochs')).toBeVisible()
  await page.getByLabel('Feedback language').selectOption('Urdu')
  await expect(page.locator('[lang="ur"]')).toContainText('جواب')
  await page.screenshot({
    path: test.info().outputPath('viva.png'),
    fullPage: true,
    animations: 'disabled',
  })
  const audit = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(audit.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([])
  await page.getByText('Challenge this mark').click()
  await page.getByLabel('Reason for review').fill('Review the missing parameter.')
  await click('Record challenge')
  await expect(page.getByText(/Challenge recorded/)).toBeVisible()
  await page.getByLabel('Your response').fill('epochs')
  await click('Assess answer')
  await expect(page.getByText(/Question 3 · Intermediate/)).toBeVisible()
  await page.reload()
  await tab.click()
  await click('Resume')
  await page.getByLabel('Your response').fill('samples and accuracy')
  await click('Assess answer')
  await expect(page.getByText('Viva performance report')).toBeVisible()
  await expect(page.getByText(/3 \/ 3 marks · 3 answered · 1 disputed/)).toBeVisible()
  await click('Switch to dark mode')
  await page.setViewportSize({ width: 375, height: 812 })
  await page.screenshot({
    path: test.info().outputPath('viva-phone.png'),
    fullPage: true,
    animations: 'disabled',
  })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  await click('Saved sessions')
  await click('Delete session')
  await click('Confirm deletion')
  await expect(page.getByText('No practice sessions yet.')).toBeVisible()
  expect(requests).toEqual([])
})
