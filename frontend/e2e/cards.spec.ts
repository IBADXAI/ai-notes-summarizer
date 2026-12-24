import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import AxeBuilder from '@axe-core/playwright'

test('daily flashcards persist dates, support keyboard and swipe, and keep practice separate', async ({
  page,
}) => {
  test.setTimeout(70000)
  const outside: string[] = []
  page.on('request', (r) => {
    if (new URL(r.url()).hostname !== '127.0.0.1') outside.push(r.url())
  })
  const api = page.request
  await api.post('/api/auth/register', {
    data: { email: randomUUID() + '@example.com', password: 'test-password' },
  })
  const book = await (
    await api.post('/api/notebooks', { data: { title: 'Research methods' } })
  ).json()
  const path = '/api/notebooks/' + book.id + '/cards'
  await api.post(path, { data: { front: 'Variable', back: 'A measured quantity.' } })
  await page.goto('/dashboard')
  const tab = page.getByRole('tab', { name: 'Flashcards', exact: true })
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await tab.click()
  await click('Create a card')
  await page.getByLabel('Front', { exact: true }).fill('Control group')
  await page.getByLabel('Back', { exact: true }).fill('A group used for comparison.')
  await click('Save card')
  await expect(page.getByText('Added 1 card.')).toBeVisible()
  await click('Review due cards')
  const modal = page.getByRole('dialog')
  const face = modal.locator('.card-flip')
  await expect(face).toContainText('Variable')
  await page.keyboard.press('ArrowRight')
  await expect(face).toContainText('Control group')
  await click('Shuffle')
  await expect(face).toContainText('Variable')
  await page.keyboard.press('Space')
  await expect(face).toHaveAttribute('aria-pressed', 'true')
  await page.screenshot({ path: test.info().outputPath('cards.png'), animations: 'disabled' })
  const audit = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(audit.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([])
  await click('Good')
  await expect(modal.getByText('1 of 2 reviewed')).toBeVisible()
  await face.click()
  await click('Again')
  await expect(modal.getByText('Session complete')).toBeVisible()
  await click('Restart in practice mode')
  await expect(face).toBeVisible()
  await face.click()
  await click('Easy')
  await expect(modal.getByText('1 of 2 reviewed')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.reload()
  await tab.click()
  await expect(page.getByText('Variable', { exact: true })).toBeVisible()
  const rows = await (await api.get(path)).json()
  expect(rows.map((c: { ready: boolean; reviews: number }) => [c.ready, c.reviews])).toEqual([
    [true, 1],
    [false, 1],
  ])
  await page.getByText('Variable', { exact: true }).click()
  await page.getByText('Review history · 1').filter({ visible: true }).click()
  await expect(page.getByText(/Good · Due/)).toBeVisible()
  await click('Edit card')
  await modal.getByRole('textbox', { name: 'Front', exact: true }).fill('Independent variable')
  await click('Save card')
  await expect(page.getByText('Independent variable', { exact: true })).toBeVisible()
  await click('Switch to dark mode')
  await page.setViewportSize({ width: 375, height: 812 })
  await click('Review due cards')
  await expect(face).toContainText('Independent variable')
  const box = await face.boundingBox()
  const session = await page.context().newCDPSession(page)
  const start = { x: box!.x + box!.width * 0.8, y: box!.y + box!.height * 0.5 }
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] })
  await session.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: start.x - 130, y: start.y }],
  })
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect(face).toContainText('Control group')
  await page.screenshot({ path: test.info().outputPath('daily-phone.png'), animations: 'disabled' })
  expect(await modal.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true)
  await page.keyboard.press('Escape')
  await click('Delete card')
  await click('Confirm')
  await expect(page.getByText('Independent variable', { exact: true })).toHaveCount(0)
  await click('Reset review history')
  await click('Confirm')
  await expect(page.getByText('Review history reset.')).toBeVisible()
  expect((await (await api.get(path)).json())[0].reviews).toBe(0)
  expect(outside).toEqual([])
})
