import { expect, test } from '@playwright/test'
import { randomUUID } from 'node:crypto'

test('pending work settles visually, pauses offscreen and respects reduced motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.request.post('/api/auth/register', {
    data: { email: randomUUID() + '@example.com', password: 'test-password' },
  })
  await page.goto('/dashboard')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Try Sample Notes').click()
  let release!: () => void
  const hold = new Promise<void>((r) => {
    release = r
  })
  let requests = 0
  await page.route('**/api/summarize', async (route) => {
    requests++
    await hold
    await route.continue()
  })
  await button('Generate Summary').click()
  const pages = page.locator('.compressing')
  await pages.scrollIntoViewIfNeeded()
  await expect(pages).not.toHaveClass(/offscreen/)
  await expect(page.locator('.compressing i').first()).toHaveCSS('animation-iteration-count', '1')
  await page.getByRole('tab', { name: 'Home' }).press('End')
  await expect(pages).toHaveClass(/offscreen/)
  await expect(page.locator('.compressing i').first()).toHaveCSS('animation-play-state', 'paused')
  await page.getByRole('tab', { name: 'Settings' }).press('Home')
  await pages.scrollIntoViewIfNeeded()
  await expect
    .poll(() =>
      page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length),
    )
    .toBe(0)
  expect(requests).toBe(1)
  release()
  await expect(page.getByRole('heading', { name: 'Generated Summary' })).toBeVisible()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await button('Compare with source').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  expect(
    await page.evaluate(() =>
      document
        .getAnimations()
        .filter((a) => Number(a.effect?.getComputedTiming().duration) >= 1)
        .map((a) => a.constructor.name),
    ),
  ).toEqual([])
})
