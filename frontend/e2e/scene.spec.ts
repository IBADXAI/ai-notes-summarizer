import { expect, test } from '@playwright/test'

test('the hinged notebook works with a keyboard and has a reduced motion layout', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.emulateMedia({ colorScheme: 'light' })
  const external: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).hostname !== '127.0.0.1') external.push(request.url())
  })
  await page.goto('/')
  const book = page.getByRole('button', { name: /open notebook/i })
  await expect(book).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const shot = async (name: string) =>
    page.screenshot({ path: test.info().outputPath(name + '.png'), animations: 'disabled' })
  await shot('login')
  await page.mouse.move(150, 300)
  await expect(page.locator('.desk')).toHaveAttribute('style', /--pitch/)
  await page.mouse.move(1200, 400)
  await expect(page.locator('.desk')).not.toHaveAttribute('style', /--pitch/)
  await book.press('Enter')
  const close = page.getByRole('button', { name: /close notebook/i })
  await expect(close).toHaveAttribute('aria-expanded', 'true')
  await shot('open')
  await close.press('Space')
  await expect(book).toHaveAttribute('aria-expanded', 'false')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  await page.getByRole('link', { name: 'Sign up' }).click()
  await expect(page.getByLabel('Full name')).toBeVisible()
  await shot('signup')
  await page.setViewportSize({ width: 375, height: 812 })
  await shot('signup-phone')
  await book.click()
  await shot('open-phone')
  await close.click()
  await page.getByRole('link', { name: 'Log in' }).click()
  await page.getByRole('button', { name: 'Switch to light mode' }).click()
  await shot('login-phone')
  expect(external).toEqual([])
})
